"use client";
import Icon from "./Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import CrewAnswers from "./CrewAnswers";
import type { TripStore } from "@/lib/useTrip";
import type { Member, Card } from "@/lib/types";
import Anthem from "./Anthem";
import { browserClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { BACKGROUNDS, LIGHTS, KITS, DEFAULTS, MAX_PHOTOS } from "@/lib/portrait";
import { SKILL } from "@/lib/engine";

const ATTRS = [
  { k: "level", l: "Ski level", i: "peak" }, { k: "apres", l: "Après", i: "beer" }, { k: "sleep", l: "Runs on no sleep", i: "moon" },
  { k: "cook", l: "Cooking", i: "chef" }, { k: "drive", l: "Driving", i: "car" }, { k: "fun", l: "Good-times meter", i: "party" },
  { k: "funny", l: "Funny", i: "laugh" }, { k: "nav", l: "Knows the way", i: "compass" }, { k: "rely", l: "Reliability", i: "shield" },
];
const W: Record<string, number> = { level: 2, apres: 1.5, sleep: 0.8, cook: 0.8, drive: 1, fun: 1.4, funny: 1, nav: 1, rely: 1.2 };
const ovrOf = (r: Record<string, number> = {}) => Math.round(Object.keys(W).reduce((a, k) => a + (r[k] ?? 75) * W[k], 0) / Object.values(W).reduce((a, b) => a + b, 0));
const tierOf = (o: number) => (o >= 90 ? ["diamond", "Diamond"] : o >= 86 ? ["amethyst", "Amethyst"] : o >= 82 ? ["ruby", "Ruby"] : o >= 78 ? ["gold", "Gold"] : ["silver", "Silver"]);
const barColor = (v: number) => (v >= 90 ? "#7FE7FF" : v >= 80 ? "#5BCF72" : v >= 60 ? "#F2C14E" : "#FF5D6C");
// Anthem: each crew picks a Spotify track; it starts once per session (see Anthem.tsx).
export const trackId = (s?: string) => (s || "").match(/track[/:]([A-Za-z0-9]{10,40})/)?.[1] || (/^[A-Za-z0-9]{22}$/.test(s || "") ? s : undefined);

// Portraits live in a private bucket; the card stores "sb:<path>". Signed links last a day and are
// reused until near expiry (in memory and localStorage), so the browser cache keeps the image too.
const signed = new Map<string, { url: string; exp: number }>();
function cachedLink(path: string) {
  const hit = signed.get(path);
  if (hit && hit.exp > Date.now()) return hit.url;
  try { const v = JSON.parse(localStorage.getItem(`gondola-img:${path}`) || "null"); if (v && v.exp > Date.now()) { signed.set(path, v); return v.url as string; } } catch {}
  return undefined;
}
// A portrait that was just made comes back with a signed link: keep it so the card shows it at once.
function rememberLink(path: string, url: string) {
  const v = { url, exp: Date.now() + 23 * 3600e3 };
  signed.set(path, v); try { localStorage.setItem(`gondola-img:${path}`, JSON.stringify(v)); } catch {}
}
export function useImage(src?: string) {
  const [url, setUrl] = useState<string | undefined>(src && !src.startsWith("sb:") ? src : undefined);
  useEffect(() => {
    if (!src) { setUrl(undefined); return; }
    if (!src.startsWith("sb:")) { setUrl(src); return; }
    const path = src.slice(3);
    const hit = cachedLink(path); if (hit) { setUrl(hit); return; }
    const sb = browserClient(); if (!sb) return;
    let alive = true;
    sb.storage.from("portraits").createSignedUrl(path, 86400).then(({ data }: any) => {
      if (!data?.signedUrl) return;
      const v = { url: data.signedUrl, exp: Date.now() + 23 * 3600e3 };
      signed.set(path, v); try { localStorage.setItem(`gondola-img:${path}`, JSON.stringify(v)); } catch {}
      if (alive) setUrl(v.url);
    });
    return () => { alive = false; };
  }, [src]);
  return url;
}

// Falling snow over the card photo, in two layers (behind and in front of the rider). Seeded by name
// so the server and the browser draw the same flakes.
function Snow({ layer, seed }: { layer: "back" | "front"; seed: string }) {
  let h = 0; for (const ch of seed + layer) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 2 ** 32; };
  const n = layer === "back" ? 26 : 14;
  return (
    <svg className={`snow ${layer}`} viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const r = layer === "back" ? 0.6 + rnd() * 1.1 : 1.2 + rnd() * 1.8;
        const dur = (layer === "back" ? 9 : 5) + rnd() * 5;
        return <circle key={i} className="flake" cx={(rnd() * 200).toFixed(1)} cy={(rnd() * 30 - 20).toFixed(1)} r={r.toFixed(2)} fill="#fff" opacity={(0.45 + rnd() * 0.5).toFixed(2)} style={{ animationDuration: `${dur.toFixed(1)}s`, animationDelay: `-${(rnd() * dur).toFixed(1)}s` }} />;
      })}
    </svg>
  );
}

// A rider's face: their card photo when they made one, else their initial.
export function Face({ src, name }: { src?: string; name: string }) {
  const url = useImage(src && (/^https:\/\//.test(src) || src.startsWith("sb:")) ? src : undefined);
  return url ? <img className="av face" src={url} alt="" /> : <i className="av">{(name || "?")[0]?.toUpperCase()}</i>;
}

// makeCard: a rider who hasn't answered the survey has no card yet, so their own card sends them to the
// survey ("Make your card") instead of offering a photo or an edit.
export function PlayerCard({ m, onEdit, mine, makeCard }: { m: Member; onEdit?: () => void; mine?: boolean; makeCard?: () => void }) {
  const r = m.card.r || {};
  const avatar = useImage(m.card.avatar);
  const o = ovrOf(r); const [tc, tl] = tierOf(o);
  const ref = useRef<HTMLElement>(null);
  const tilt = (e: React.PointerEvent) => {
    const el = ref.current; if (!el) return; const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    el.classList.add("live"); el.style.setProperty("--rx", `${(y * -9).toFixed(2)}deg`); el.style.setProperty("--ry", `${(x * 11).toFixed(2)}deg`);
    el.style.setProperty("--px", `${(x * -10).toFixed(1)}px`); el.style.setProperty("--gx", `${Math.round((x + 0.5) * 100)}%`); el.style.setProperty("--py", `${(y * -8).toFixed(1)}px`);
  };
  const reset = () => { const el = ref.current; if (!el) return; el.classList.remove("live"); ["--rx", "--ry", "--px", "--py"].forEach((p) => el.style.setProperty(p, "0")); };
  return (
    <article ref={ref} className={`pc t-${tc}`} onPointerMove={tilt} onPointerLeave={reset}>
      <div className="inner">
        <div className="phwrap">
          <div className="ph">
            <Snow layer="back" seed={m.name} />
            <div className="pimg">
              {avatar ? <img src={avatar} alt={`${m.name}'s card photo`} /> : mine && makeCard ? <button type="button" className="av-fallback av-add" onClick={makeCard}><span>{m.name[0]}</span><small><Icon name="sparkles" size={14} /> Make your card</small></button> : mine && onEdit ? <button type="button" className="av-fallback av-add" onClick={onEdit}><span>{m.name[0]}</span><small><Icon name="camera" size={14} /> Add your photo</small></button> : <div className="av-fallback">{m.name[0]}</div>}
            </div>
            <i className="sweep" />
            <i className="glare" style={{ left: "72%", top: "18%" }} />
            {m.role === "owner" && <span className="capt" title="Trip captain" aria-label="Trip captain"><span className="capt-hat" aria-hidden><Icon name="crown" size={14} /></span><b>C</b></span>}
            <i className="glare" style={{ left: "24%", top: "62%", animationDelay: "1.7s" }} />
            <Snow layer="front" seed={m.name} />
          </div>
          <div className="ov"><div className="ovr">{o}<small>OVR</small></div><span className="tier">{tl}</span></div>
          <div className="nm"><div className="pname">{m.name}</div><div className="ppos">{m.card.pos || "Rookie"}</div></div>
        </div>
        {m.card.meta && <div className="pmeta">{m.card.meta}</div>}
        <div className="attrs">
          {ATTRS.map((a) => (
            <div className="at" key={a.k}><span className="lbl"><Icon name={a.i} size={13} /> {a.l}</span><span className="v">{r[a.k] ?? 75}</span>
              <span className="bar"><i style={{ width: `${r[a.k] ?? 75}%`, background: barColor(r[a.k] ?? 75) }} /></span></div>
          ))}
        </div>
        <div className="badges">{(m.card.badges || []).map((b) => <span className="badge" key={b}>{b}</span>)}</div>
        {mine && makeCard ? <div className="row" style={{ marginTop: 8 }}><button className="btn small" type="button" onClick={makeCard}><Icon name="sparkles" size={16} /> Make your card</button></div>
        : onEdit && <div className="row" style={{ marginTop: 8 }}>
          {mine && !m.card.avatar
            ? <button className="btn small" type="button" onClick={onEdit}><Icon name="camera" size={16} /> Add your photo</button>
            : <button className="btn ghost small" type="button" onClick={onEdit}>{mine ? "Edit my card" : "Edit card"}</button>}
        </div>}
      </div>
    </article>
  );
}

// Phone photos are often 5+ MB. Shrink to 1600 px JPEG in the browser before upload, honouring EXIF rotation.
async function shrink(f: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" } as any);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
    return blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

function useImagesReady() {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => { fetch("/api/portrait").then((r) => r.json()).then((j) => setReady(!!j.ready)).catch(() => setReady(null)); }, []);
  return ready;
}



function Thumb({ f }: { f: File }) {
  const [u, setU] = useState<string>();
  useEffect(() => { const x = URL.createObjectURL(f); setU(x); return () => URL.revokeObjectURL(x); }, [f]);
  return u ? <img className="thumb" src={u} alt="" /> : null;
}

function PortraitMaker({ tripId, onMade, initial, stats, kit, current, ride }: { tripId: string; onMade: (path: string, opts: any, url: string) => void; initial?: Card["portrait"]; stats: Record<string, number>; kit: string; current?: string; ride?: string }) {
  const currentUrl = useImage(current);
  const [opts, setOpts] = useState({ background: initial?.background || DEFAULTS.background, light: initial?.light || DEFAULTS.light, // The gear in the portrait follows the survey (skis or snowboard), with no choice to make here.
    gear: ride === "ski" || ride === "board" ? ride : initial?.gear || "board" });
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const ready = useImagesReady();

  const make = async () => {
    if (busy) return;
    if (!files.length) { setMsg("Add at least one photo of yourself."); return; }
    setBusy(true); setMsg("");
    const fd = new FormData(); fd.set("tripId", tripId); Object.entries(opts).forEach(([k, v]) => fd.set(k, v)); fd.set("stats", JSON.stringify(stats)); files.forEach((f) => fd.append("photo", f));
    try {
      const r = await fetch("/api/portrait", { method: "POST", body: fd }); const j = await r.json();
      if (!r.ok) { setMsg(j.error || "Couldn't make it."); return; }
      rememberLink(j.path, j.url); setPreview(j.url); onMade(j.path, opts, j.url); track("portrait_made", { redo: !!preview }); setMsg("");
    } catch { setMsg("Couldn't reach the server."); } finally { setBusy(false); }
  };
  return (
    <div className="panel">
      <b>Portrait</b>
      <div className="tgrid">
        <label className="fld"><span>Background</span><select className="field" value={opts.background} onChange={(e) => setOpts({ ...opts, background: e.target.value })}>{BACKGROUNDS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></label>
        <label className="fld"><span>Light</span><select className="field" value={opts.light} onChange={(e) => setOpts({ ...opts, light: e.target.value })}>{LIGHTS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></label>
      </div>
      {!preview && currentUrl && <img className="pv big" src={currentUrl} alt="Your current portrait" />}
      <div className="fld">
        <div className="pick">
          <label className="btn ghost small pick-btn"><Icon name="camera" size={16} /> {files.length ? "Change photos" : "Choose photos"}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={async (e) => { const fs = await Promise.all([...(e.target.files || [])].slice(0, MAX_PHOTOS).map(shrink)); setFiles(fs); if (fs.length) track("photo_uploaded", { photos: fs.length }); }} /></label>
          {files.map((f, i) => <Thumb key={i} f={f} />)}
        </div>
        <span className="fine">Selfies of you only. Photos aren&apos;t stored.</span></div>
      {busy && <div className="pv big sk sk-portrait" role="status" aria-label="Making your portrait" />}
      {preview && !busy && <img className="pv big" src={preview} alt="Your new portrait" />}
      <div className="row"><button className="btn small" type="button" disabled={busy || ready === false || !files.length} onClick={make}>{busy ? "Working…" : preview ? "↻ Try again" : currentUrl ? "Make a new portrait" : "Make my portrait"}</button>
        {ready === false && <span className="hint">Portraits are off for now.</span>}</div>
      {msg && <span className="hint">{msg}</span>}
    </div>
  );
}

function Editor({ m, onSave, onClose, tripId, canMake, kit, canRename, answers }: { m: Member; onSave: (c: Card, name: string) => void; onClose: () => void; tripId: string; canMake: boolean; kit: string; canRename?: boolean; answers?: { ride?: string; skill?: number } }) {
  // The card's gear line starts from the rider's survey answers (ski or board, and level) when it's empty.
  const fromSurvey = answers ? [answers.ride === "ski" ? "Ski" : answers.ride === "board" ? "Snowboard" : "", SKILL.find((s: any) => s.v === +(answers.skill || 0))?.l || ""].filter(Boolean).join(" · ") : "";
  const [c, setC] = useState<Card>({ r: {}, badges: [], ...m.card, meta: m.card.meta || fromSurvey || undefined });
  const [name, setName] = useState(m.name || "");
  const [badges, setBadges] = useState((m.card.badges || []).join(", "));
  const portrait = canMake
    ? <PortraitMaker tripId={tripId} current={m.card.avatar} initial={c.portrait} stats={c.r || {}} kit={kit} ride={answers?.ride} onMade={(path, opts) => setC((x) => ({ ...x, avatar: "sb:" + path, portrait: { background: opts.background, light: opts.light, gear: opts.gear, kit } }))} />
    : <input className="field" placeholder="Photo link (https://…)" value={c.avatar?.startsWith("sb:") ? "" : c.avatar || ""} onChange={(e) => setC({ ...c, avatar: e.target.value })} />;
  return (
    <div className="panel" role="dialog" aria-label={`Edit ${m.name}'s card`}>
      <h3>{canRename ? "Your card" : `${m.name}'s card`}</h3>
      {canRename && <label className="namefield"><span>Your name in this trip</span>
        <input className="field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        <small className="hint">The crew sees this name everywhere in the trip: the crew list, votes and emails. Your account name stays as it is.</small></label>}
      <input className="field" aria-label="Position" placeholder="Position, like Après Captain" value={c.pos || ""} maxLength={40} onChange={(e) => setC({ ...c, pos: e.target.value })} />
      <input className="field" aria-label="Height, ski or board, level" placeholder="Height · ski or board · level" value={c.meta || ""} maxLength={60} onChange={(e) => setC({ ...c, meta: e.target.value })} />
      <input className="field" aria-label="Badges, up to 4, comma separated" placeholder="Badges, up to 4" value={badges} onChange={(e) => setBadges(e.target.value)} />
      <b>Ratings</b>
      <div className="cardedit">
        {ATTRS.map((a) => (
          <label key={a.k} style={{ display: "contents" }}>
            <span><Icon name={a.i} size={14} /> {a.l}: <b>{c.r?.[a.k] ?? 75}</b></span>
            <input type="range" min={40} max={99} value={c.r?.[a.k] ?? 75} onChange={(e) => setC({ ...c, r: { ...c.r, [a.k]: +e.target.value } })} />
          </label>
        ))}
      </div>
      {portrait}
      <div className="row">
        <button className="btn small" type="button" onClick={() => {
          const avatar = c.avatar && (/^https:\/\//.test(c.avatar) || c.avatar.startsWith("sb:")) ? c.avatar : undefined;
          onSave({ ...c, avatar, badges: badges.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4) }, name);
        }} disabled={canRename && !name.trim()}>Save card</button>
        <button className="btn ghost small" type="button" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

export default function Crew({ store, onInvite, startEdit, onSurvey }: { store: TripStore; onInvite?: () => void; startEdit?: string | null; onSurvey?: () => void }) {
  // Each rider edits only their own card (the database enforces it too). In the demo, any card.
  const canEdit = (id: string) => !store.live || id === store.meId;
  const members = store.members;
  const answered = !!store.responses.find((r) => r.userId === store.meId);
  // No card to edit before the survey: their own card sends them there instead.
  const [edit, setEdit] = useState<string | null>(startEdit && (answered || startEdit !== store.meId) ? startEdit : null);
  const editing = members.find((m) => m.id === edit);

  return (
    <section className="sec">
      {onInvite && <div className="panel invrow"><span className="grow"><b>{members.length} {members.length === 1 ? "rider" : "riders"}</b><span className="hint"> · anyone with the link can join</span></span><button className="btn small" type="button" onClick={onInvite}>Invite</button></div>}
      <Restyle store={store} />
      {editing ? (
        <Editor m={editing} answers={store.responses.find((r) => r.userId === editing.id)} kit={store.trip.details.crewKit || DEFAULTS.kit} tripId={store.trip.id} canMake={store.live && editing.id === store.meId} onClose={() => setEdit(null)} canRename={editing.id === store.meId || !store.live} onSave={async (c, name) => { await store.updateCard(editing.id, c); if (name.trim() && name.trim() !== editing.name) { try { await store.renameMember(editing.id, name); } catch { alert("Your card is saved, but the new name didn't save. Try again."); } } setEdit(null); }} />
      ) : <CrewCarousel members={members} meId={store.meId} onEdit={(id) => setEdit(id)} canEdit={canEdit} onMakeCard={store.live && !answered ? onSurvey : undefined} />}
      {!editing && store.responses.length > 0 && <CrewAnswers store={store} />}
      <CrewExtras store={store} />
    </section>
  );
}

// The crew's cards on a turning prism (three or more riders) or a flipping card (two): swipe, tap a
// name, or use the arrows. Used in the Crew tab and in the trip summary.
export function CrewCarousel({ members, meId, onEdit, canEdit, start, onMakeCard }: { members: Member[]; meId: string | null; onEdit?: (id: string) => void; canEdit?: (id: string) => boolean; start?: number; onMakeCard?: () => void }) {
  const N = Math.max(members.length, 1);
  const step = 360 / N;
  const [cur, setCur] = useState(start || 0);
  const [angle, setAngle] = useState(-(start || 0) * step);
  const [h, setH] = useState(640);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; base: number } | null>(null);
  const [w, setW] = useState(320);
  const radius = N < 3 ? 0 : Math.round(w / (2 * Math.tan(Math.PI / N)) + 8);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const measure = () => {
      if (!box.current) return; setW(box.current.clientWidth);
      const hs = [...box.current.querySelectorAll(".pc")].map((el) => (el as HTMLElement).offsetHeight);
      if (hs.length) setH(Math.max(...hs));
    };
    measure(); const t = setTimeout(measure, 300); window.addEventListener("resize", measure);
    return () => { clearTimeout(t); window.removeEventListener("resize", measure); };
  }, [members.length]);
  const go = (i: number) => {
    if (N < 2) return;
    let d = (((i - cur) % N) + N) % N; if (d > N / 2) d -= N;
    setCur(((i % N) + N) % N); setAngle((a) => a - d * step);
  };
  const editFor = (id: string) => (onEdit && (!canEdit || canEdit(id)) ? () => onEdit(id) : undefined);
  return (
    <>
      <div className="cwrap">
        <button type="button" className="side" style={{ left: "calc(50% - 230px)" }} aria-label="Previous player" onClick={() => go(cur - 1)}>‹</button>
        <div className={`crew${dragging ? " dragging" : ""}`} ref={box} style={{ height: h }} tabIndex={0}
          onKeyDown={(e) => { if (e.key === "ArrowRight") go(cur + 1); if (e.key === "ArrowLeft") go(cur - 1); }}
          onPointerDown={(e) => { if (N < 2 || (e.target as HTMLElement).closest("button,a,input")) return; drag.current = { x: e.clientX, base: angle }; }}
          onPointerMove={(e) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; if (!dragging && Math.abs(dx) < 6) return; if (!dragging) setDragging(true); setAngle(drag.current.base + (dx / (w || 320)) * step * 1.2); }}
          onPointerUp={(e) => { if (!drag.current) return; const dx = e.clientX - drag.current.x, base = drag.current.base; drag.current = null; setDragging(false); setAngle(base); if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); }}
          onPointerCancel={() => { if (!drag.current) return; setAngle(drag.current.base); drag.current = null; setDragging(false); }}>
          {N >= 2 ? (
            <div className="prism" style={{ height: h, transform: `translateZ(-${radius}px) rotateY(${angle}deg)` }}>
              {members.map((m, i) => (
                <div className="face" key={m.id} style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}>
                  <PlayerCard m={m} mine={m.id === meId} onEdit={editFor(m.id)} makeCard={m.id === meId ? onMakeCard : undefined} />
                </div>
              ))}
            </div>
          ) : members[cur] ? <PlayerCard m={members[cur]} mine={members[cur].id === meId} onEdit={editFor(members[cur].id)} makeCard={members[cur].id === meId ? onMakeCard : undefined} /> : null}
        </div>
        <button type="button" className="side" style={{ right: "calc(50% - 230px)" }} aria-label="Next player" onClick={() => go(cur + 1)}>›</button>
      </div>
      <div className="cnav">
        <button type="button" aria-label="Previous player" onClick={() => go(cur - 1)}>‹</button>
        <div className="cdots">{members.map((m, i) => <button key={m.id} type="button" aria-current={i === cur} aria-label={m.name} onClick={() => go(i)}>{(m.name || "?").split(" ")[0]}</button>)}</div>
        <button type="button" aria-label="Next player" onClick={() => go(cur + 1)}>›</button>
      </div>
    </>
  );
}

// When the captain changes the crew kit, each rider can restyle their portrait without new photos.
function Restyle({ store }: { store: TripStore }) {
  const me = store.members.find((m) => m.id === store.meId);
  const kit = store.trip.details.crewKit || DEFAULTS.kit;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!store.live || !me?.card?.avatar?.startsWith("sb:") || (me.card.portrait?.kit || "") === kit) return null;
  const label = (KITS.find((k) => k.v === kit) || KITS[0]).l;
  const run = async () => {
    if (busy) return; setBusy(true); setMsg("Restyling your portrait. This can take up to a minute.");
    const fd = new FormData(); fd.set("tripId", store.trip.id); fd.set("mode", "restyle");
    try {
      const r = await fetch("/api/portrait", { method: "POST", body: fd }); const j = await r.json();
      if (!r.ok) { setMsg(j.error || "Couldn't restyle it."); return; }
      await store.updateCard(me.id, j.card); setMsg("Done.");
    } catch { setMsg("Couldn't reach the server."); } finally { setBusy(false); }
  };
  return (
    <div className="editing row" style={{ justifyContent: "space-between" }}>
      <span>New crew kit: <b>{label}</b></span>
      <button className="btn small" type="button" disabled={busy} onClick={run}>{busy ? "Working…" : "Restyle my portrait"}</button>
      {msg && <span className="hint">{msg}</span>}
    </div>
  );
}

// Two colours for each crew kit's swatch.
const SWATCH: Record<string, [string, string]> = { olive: ["#56663a", "#f26b1d"], black: ["#151515", "#d62828"], retro: ["#ff3fa4", "#18c3b4"], alpine: ["#f4f6fa", "#1f3a6b"] };
const swatch = (v: string) => { const [a, b] = SWATCH[v] || SWATCH.olive; return { background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }; };

function CrewExtras({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const id = trackId(d.anthem);
  const [link, setLink] = useState(d.anthem || "");
  const [editing, setEditing] = useState(false);
  const isOwner = store.members.find((m) => m.id === store.meId)?.role === "owner";
  const kit = d.crewKit || DEFAULTS.kit;
  const kitLabel = (KITS.find((k) => k.v === kit) || KITS[0]).l;
  const bad = !!link && !trackId(link);
  const save = async () => { if (bad) return; await store.updateDetails((x) => ({ ...x, anthem: link.trim() || undefined })); setEditing(false); };
  return (
    <div className="panel xtra">
      <div className="xhead"><h3><Icon name="music" /> Crew anthem</h3>{!editing && <button className="linkbtn" type="button" onClick={() => setEditing(true)}>{id ? "Change" : "Add a song"}</button>}</div>
      {editing && (
        <form className="anin" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <input className="field" inputMode="url" autoFocus placeholder="Paste a Spotify song link" aria-label="Spotify song link" value={link} onChange={(e) => setLink(e.target.value)} />
          <button className="btn small" type="submit" disabled={bad}>Save</button>
          <button className="btn ghost small" type="button" onClick={() => { setLink(d.anthem || ""); setEditing(false); }}>Cancel</button>
          {bad && <span className="hint">That isn&apos;t a Spotify song link.</span>}
        </form>
      )}
      {id && <Anthem track={id} />}
      <div className="xhead"><h3><Icon name="shirt" /> Crew kit</h3>{!isOwner && <span className="kitnow"><i style={swatch(kit)} />{kitLabel}</span>}</div>
      {isOwner ? <>
        <div className="kits" role="radiogroup" aria-label="Crew kit">
          {KITS.map((k) => <button key={k.v} type="button" role="radio" aria-checked={k.v === kit} className={`kit${k.v === kit ? " on" : ""}`} onClick={() => store.updateDetails((x) => ({ ...x, crewKit: k.v }))}><i style={swatch(k.v)} /><small>{k.l}</small></button>)}
        </div>
      </> : null}
    </div>
  );
}
