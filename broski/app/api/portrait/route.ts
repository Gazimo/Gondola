import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { portraitPrompt, posterPrompt, restylePrompt, topTraits, DEFAULTS, MAX_PHOTOS, MAX_BYTES, OK_TYPES } from "@/lib/portrait";

// POST /api/portrait — makes a crew image with Gemini's image model and stores it in the
// private "portraits" bucket under <trip id>/. Uploaded selfies are sent to the model and
// not stored. Needs GEMINI_API_KEY; GEMINI_IMAGE_MODEL overrides the model.
export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
const PER_USER_DAY = Number(process.env.IMAGES_PER_USER_DAY || 4);
const PER_TRIP_DAY = Number(process.env.IMAGES_PER_TRIP_DAY || 20);
// A cap for the whole site, so a rush of new trips can't run up the Gemini bill.
const SITE_DAY = Number(process.env.IMAGES_PER_DAY || 60);

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

async function generate(parts: Part[]) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Image generation isn't set up yet (GEMINI_API_KEY is missing)."), { status: 501 });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"] } }),
  });
  if (!r.ok) {
    let detail = "";
    try { detail = String((await r.json())?.error?.message || "").slice(0, 240); } catch {}
    console.error("gemini", r.status, detail);
    const why = r.status === 429 ? "The Google key is out of quota. Image generation needs billing turned on for that key."
      : r.status === 403 || r.status === 401 ? "The Google key was refused. Check that it's a Gemini API key from Google AI Studio."
      : r.status === 404 ? `The image model ${MODEL} isn't available to this key.`
      : "The image model couldn't make this one.";
    throw Object.assign(new Error(`${why} (Google said ${r.status}${detail ? `: ${detail}` : ""})`), { status: 502 });
  }
  const j = await r.json();
  const cand = j.candidates?.[0];
  const out = (cand?.content?.parts || []).find((p: any) => p.inline_data || p.inlineData);
  const img = out?.inline_data || out?.inlineData;
  if (!img?.data) {
    const reason = j.promptFeedback?.blockReason || cand?.finishReason || "no image";
    console.error("gemini empty", reason);
    throw Object.assign(new Error(`No image came back (${reason}). Try another photo, face clearly visible.`), { status: 502 });
  }
  return { mime: img.mime_type || img.mimeType || "image/png", data: Buffer.from(img.data, "base64") };
}

// GET tells the page whether image generation is switched on, without revealing anything else.
export async function GET() {
  return NextResponse.json({ ready: !!process.env.GEMINI_API_KEY });
}

export async function POST(req: Request) {
  const sb = await serverClient();
  if (!sb) return NextResponse.json({ error: "Sign-in isn't set up." }, { status: 501 });
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const form = await req.formData();
  const tripId = String(form.get("tripId") || "");
  const mode = String(form.get("mode") || "portrait");
  const { data: member } = await sb.from("trip_members").select("user_id").eq("trip_id", tripId).eq("user_id", u.user.id).maybeSingle();
  if (!member) return NextResponse.json({ error: "You're not on this trip." }, { status: 403 });

  // Daily limits: every image bills the site owner's Gemini key.
  const since = new Date(Date.now() - 864e5).toISOString();
  const [site, mine, trip] = await Promise.all([
    sb.rpc("images_today"),
    sb.from("image_log").select("id", { count: "exact", head: true }).eq("user_id", u.user.id).gte("created_at", since),
    sb.from("image_log").select("id", { count: "exact", head: true }).eq("trip_id", tripId).gte("created_at", since),
  ]);
  // Until the images_today function exists in the database, this check is skipped (site.error).
  if (!site.error && Number(site.data ?? 0) >= SITE_DAY) return NextResponse.json({ error: "Gondola made all the portraits it can today. Try again tomorrow." }, { status: 429 });
  if ((mine.count ?? 0) >= PER_USER_DAY) return NextResponse.json({ error: `That's ${PER_USER_DAY} images for you today. Try again tomorrow.` }, { status: 429 });
  if ((trip.count ?? 0) >= PER_TRIP_DAY) return NextResponse.json({ error: `This trip made ${PER_TRIP_DAY} images today. Try again tomorrow.` }, { status: 429 });

  try {
    const parts: Part[] = [];
    if (mode === "poster") {
      const { data: ms } = await sb.from("trip_members").select("card").eq("trip_id", tripId);
      const paths = (ms || []).map((m: any) => m.card?.avatar).filter((a: any) => typeof a === "string" && a.startsWith("sb:")).map((a: string) => a.slice(3)).slice(0, 8);
      const files = form.getAll("photo").filter((f): f is File => typeof f === "object").slice(0, MAX_PHOTOS);
      for (const f of files) {
        if (!OK_TYPES.includes(f.type) || f.size > MAX_BYTES) return NextResponse.json({ error: "Photos must be JPEG, PNG or WebP, up to 5 MB each." }, { status: 400 });
      }
      if (!paths.length && !files.length) return NextResponse.json({ error: "Add a photo of the crew, or make a portrait first." }, { status: 400 });
      const imgs: Part[] = [];
      for (const p of paths) {
        const { data: blob } = await sb.storage.from("portraits").download(p);
        if (blob) imgs.push({ inline_data: { mime_type: blob.type || "image/png", data: Buffer.from(await blob.arrayBuffer()).toString("base64") } });
      }
      const nPortraits = imgs.length;
      for (const f of files) imgs.push({ inline_data: { mime_type: f.type, data: Buffer.from(await f.arrayBuffer()).toString("base64") } });
      parts.push({ text: posterPrompt(nPortraits, files.length) }, ...imgs);
    } else if (mode === "restyle") {
      const { data: row } = await sb.from("trip_members").select("card").eq("trip_id", tripId).eq("user_id", u.user.id).single();
      const av = (row?.card as any)?.avatar;
      if (typeof av !== "string" || !av.startsWith("sb:")) return NextResponse.json({ error: "Make a portrait first." }, { status: 400 });
      const { data: blob } = await sb.storage.from("portraits").download(av.slice(3));
      if (!blob) return NextResponse.json({ error: "Couldn't read your current portrait." }, { status: 404 });
      const { data: trip } = await sb.from("trips").select("details").eq("id", tripId).single();
      parts.push({ inline_data: { mime_type: blob.type || "image/webp", data: Buffer.from(await blob.arrayBuffer()).toString("base64") } },
        { text: restylePrompt(String((trip?.details as any)?.crewKit || DEFAULTS.kit)) });
    } else {
      const files = form.getAll("photo").filter((f): f is File => typeof f === "object").slice(0, MAX_PHOTOS);
      if (!files.length) return NextResponse.json({ error: "Add at least one photo of yourself." }, { status: 400 });
      for (const f of files) {
        if (!OK_TYPES.includes(f.type) || f.size > MAX_BYTES) return NextResponse.json({ error: "Photos must be JPEG, PNG or WebP, up to 5 MB each." }, { status: 400 });
      }
      const { data: trip } = await sb.from("trips").select("details").eq("id", tripId).single();
      let stats: Record<string, number> = {};
      try { stats = JSON.parse(String(form.get("stats") || "{}")); } catch {}
      for (const f of files) parts.push({ inline_data: { mime_type: f.type, data: Buffer.from(await f.arrayBuffer()).toString("base64") } });
      parts.push({ text: portraitPrompt({ background: String(form.get("background") || DEFAULTS.background), light: String(form.get("light") || DEFAULTS.light), kit: String((trip?.details as any)?.crewKit || DEFAULTS.kit), gear: form.get("gear") === "board" ? "board" : "ski", traits: topTraits(stats) }) });
    }
    const img = await generate(parts);
    // Store a 900 px WebP (about a tenth of the PNG) so cards load fast.
    let body: Buffer = img.data, type = img.mime, ext = img.mime.includes("jpeg") ? "jpg" : "png";
    try {
      const sharp = (await import("sharp")).default;
      body = await sharp(img.data).resize({ width: 900, height: 1350, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      type = "image/webp"; ext = "webp";
    } catch (e) { console.error("webp", e); }
    const path = `${tripId}/${mode === "poster" ? "poster" : u.user.id}-${Date.now()}.${ext}`;
    // A restyle replaces the card's portrait right away; a new portrait waits for "Save card".
    if (mode === "restyle") {
      const up0 = await sb.storage.from("portraits").upload(path, body, { contentType: type, cacheControl: "31536000" });
      if (up0.error) return NextResponse.json({ error: "Couldn't save the image." }, { status: 500 });
      const { data: row } = await sb.from("trip_members").select("card").eq("trip_id", tripId).eq("user_id", u.user.id).single();
      const { data: trip } = await sb.from("trips").select("details").eq("id", tripId).single();
      const card = { ...((row?.card as any) || {}), avatar: "sb:" + path, portrait: { ...(((row?.card as any) || {}).portrait || {}), kit: (trip?.details as any)?.crewKit || DEFAULTS.kit } };
      await sb.from("trip_members").update({ card }).eq("trip_id", tripId).eq("user_id", u.user.id);
      await sb.from("image_log").insert({ trip_id: tripId, user_id: u.user.id, kind: mode });
      const { data: signed } = await sb.storage.from("portraits").createSignedUrl(path, 86400);
      return NextResponse.json({ path, url: signed?.signedUrl, card });
    }
    const up = await sb.storage.from("portraits").upload(path, body, { contentType: type, cacheControl: "31536000" });
    if (up.error) return NextResponse.json({ error: "Couldn't save the image. Is the portraits bucket set up?" }, { status: 500 });
    await sb.from("image_log").insert({ trip_id: tripId, user_id: u.user.id, kind: mode });
    const { data: signed } = await sb.storage.from("portraits").createSignedUrl(path, 86400);
    return NextResponse.json({ path, url: signed?.signedUrl });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Something went wrong." }, { status: e.status || 500 });
  }
}
