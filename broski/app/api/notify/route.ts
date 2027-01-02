import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { byId, weekLabel } from "@/lib/engine";

// POST /api/notify { trip, kind: "locked" | "remind" } — the trip's emails, sent with Resend.
//  locked: when the captain locks, everyone else hears where and when, once per lock.
//  remind: riders who haven't answered yet get a nudge, at most every 3 days, once the trip is 2 days old.
// Replies go to the trip's captain (Reply-To), except on mail to the captain. Needs RESEND_API_KEY and EMAIL_FROM
// (Omri sets them in Vercel), and SUPABASE_SERVICE_ROLE_KEY to look up addresses; without them nothing is sent.
const DAY = 864e5;

async function send(key: string, from: string, to: string, subject: string, text: string, replyTo?: string) {
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;color:#14161a">${text
    .split("\n\n").map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/(https:\/\/\S+)/g, '<a href="$1">$1</a>')}</p>`).join("")}</div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  return r.ok;
}

export async function POST(req: Request) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM, admin = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let body: any = {}; try { body = await req.json(); } catch {}
  const tripId = String(body?.trip || ""), kind = String(body?.kind || "");
  if (!/^[0-9a-f-]{36}$/i.test(tripId) || !["locked", "remind"].includes(kind)) return NextResponse.json({ error: "trip and kind are needed" }, { status: 400 });
  if (!key || !from || !admin) return NextResponse.json({ sent: 0, reason: "email is not set up yet" });

  // The caller must be on the trip: read it with their own session, under the trip's access rules.
  const sb = await serverClient();
  const { data: u } = sb ? await sb.auth.getUser() : { data: { user: null } };
  if (!sb || !u.user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const { data: trip } = await sb.from("trips").select("id,name,owner,details,created_at").eq("id", tripId).maybeSingle();
  if (!trip) return NextResponse.json({ error: "not your trip" }, { status: 403 });
  if (trip.owner !== u.user.id) return NextResponse.json({ sent: 0, reason: "only the captain's actions send mail" });

  const db = createClient(SUPABASE_URL, admin, { auth: { persistSession: false } });
  const [{ data: members }, { data: resps }, { data: row, error: rowErr }] = await Promise.all([
    db.from("trip_members").select("user_id,display_name,role").eq("trip_id", tripId),
    db.from("responses").select("user_id").eq("trip_id", tripId),
    db.from("trips").select("mailed").eq("id", tripId).maybeSingle(),
  ]);
  // Without the record of sent mail (the Jan 2 SQL not run yet), send nothing rather than risk repeats.
  if (rowErr) return NextResponse.json({ sent: 0, reason: "run the Jan 2 database update first" });
  const mailed: Record<string, string> = (row as any)?.mailed || {};
  const d: any = trip.details || {};
  const emailOf = async (id: string) => { const { data } = await db.auth.admin.getUserById(id); const x: any = data?.user; return x && !x.is_anonymous ? x.email || "" : ""; };
  const captain = (members || []).find((m: any) => m.user_id === trip.owner);
  const capName = (captain?.display_name || "Your captain").split(" ")[0];
  const capMail = await emailOf(trip.owner);
  const site = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const link = `${site}/trip/${tripId}`;
  const now = Date.now();
  let targets: any[] = [], subject = "", text = (_: string) => "", stamp = "";

  if (kind === "locked") {
    const resort: any = d.locked ? byId(d.locked) : null;
    stamp = `${d.locked}|${d.week || ""}`;
    if (!resort || mailed.locked === stamp) return NextResponse.json({ sent: 0, reason: "already sent" });
    const when = d.week ? weekLabel(d.week, d.nights || 4) : "";
    targets = (members || []).filter((m: any) => m.user_id !== trip.owner);
    subject = `${trip.name}: it's ${resort.label}${when ? `, ${when}` : ""}`;
    text = (name) => `Hi ${name},\n\n${capName} locked ${resort.label}${when ? ` for ${when}` : ""}.\n\nBook your flight and mark it in Gondola, so everyone sees what's still open: ${link}\n\nCan't make it? Tap "I can't make it" on the trip and ${capName} will see it.`;
  } else {
    if (d.locked) return NextResponse.json({ sent: 0, reason: "trip is locked" });
    if (now - Date.parse(trip.created_at) < 2 * DAY) return NextResponse.json({ sent: 0, reason: "too soon" });
    if (mailed.remind && now - Date.parse(mailed.remind) < 3 * DAY) return NextResponse.json({ sent: 0, reason: "sent recently" });
    const answered = new Set((resps || []).map((r: any) => r.user_id));
    targets = (members || []).filter((m: any) => !answered.has(m.user_id) && m.user_id !== trip.owner);
    stamp = new Date(now).toISOString();
    subject = `${capName} is waiting on your answers for ${trip.name}`;
    text = (name) => `Hi ${name},\n\n${capName} is planning ${trip.name} on Gondola and the resort is picked from everyone's answers. Yours take 2 minutes: when you're free, your budget and your level.\n\n${link}`;
  }
  if (!targets.length) return NextResponse.json({ sent: 0, reason: "nobody to email" });

  let sent = 0;
  for (const m of targets) {
    const to = await emailOf(m.user_id);
    if (!to) continue;
    if (await send(key, from, to, subject, text((m.display_name || "there").split(" ")[0]), to === capMail ? undefined : capMail || undefined)) sent++;
  }
  await db.from("trips").update({ mailed: { ...mailed, [kind]: stamp } }).eq("id", tripId);
  return NextResponse.json({ sent });
}
