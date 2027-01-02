"use client";
import Icon from "./Icon";
import { useEffect, useRef, useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { tripStage } from "@/lib/stage";
import { stillOpen } from "@/lib/booked";
import { useConfirm } from "./Modal";

// Which of the five steps the trip has reached: 0 set up, 1 survey, 2 captain picks, 3 book, 4 ski.
export function wizardIndex(store: TripStore): number {
  const d = store.trip.details;
  const answered = new Set(store.responses.map((r) => r.userId));
  const setupDone = true; // there is no setup step: a new trip starts at the crew
  const ts = tripStage(d, store.members, store.responses);
  return d.locked ? (ts.stage === "book" ? 3 : 4) : setupDone ? (answered.size ? 2 : 1) : 0;
}

// The trip's journey: where the crew is, what's next for me, and a nudge for whoever we're waiting on.
export function Journey({ store, inviteUrl, go }: { store: TripStore; inviteUrl: string; go: (tab: string, setup?: boolean) => void }) {
  const d = store.trip.details;
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const owner = store.members.find((m) => m.role === "owner")?.name || "The captain";
  const answered = new Set(store.responses.map((r) => r.userId));
  const setupDone = true;
  // Set up, surveys come in, the captain locks (nobody waits on the slowest rider), then book, then ski.
  const ts = tripStage(d, store.members, store.responses);
  const stage = d.locked ? (ts.stage === "book" ? 3 : 4) : setupDone ? (answered.size ? 2 : 1) : 0;
  const STEPS = ["Set up", "Survey", "Captain picks", "Book", "Ski"];
  const open = stillOpen(d.bookings || [], store.members);
  const waitSurvey = store.members.filter((m) => !answered.has(m.id));
  const pending = stage < 3 ? waitSurvey : [];
  const text = stage < 3 ? `Ski trip "${store.trip.name}": answer the 2-minute survey so we can pick a resort: ${inviteUrl}`
    : `Ski trip "${store.trip.name}" is locked in! Check flights and lodging: ${inviteUrl}`;

  let say = "", act: [string, () => void] | null = null;
  if (!store.loaded) { say = "Loading the trip…"; }
  else if (stage === 0) {
    if (isOwner) { say = "Start here: pick when the trip could happen, then invite the crew."; act = ["Set up the trip", () => go("survey", true)]; }
    else { say = `${owner} is setting up the trip. You can answer the survey now, dates included.`; act = answered.has(store.meId || "") ? null : ["Answer the survey", () => go("survey")]; }
  } else if (stage < 3) {
    if (!answered.has(store.meId || "")) { say = "Answer the 2-minute survey. Your answers shape which resort fits."; act = ["Answer the survey", () => go("survey")]; }
    else if (isOwner) { say = `${answered.size} of ${store.members.length} answered. Pick the resort whenever you're ready; you don't need to wait for everyone.`; act = ["Pick the resort", () => go("rank")]; }
    else { say = `You're in. ${owner} picks the resort from everyone's answers.`; act = ["See the best fits", () => go("rank")]; }
  } else if (ts.stage === "book") { say = "The resort is locked. Mark what you booked so everyone sees what's still open."; act = ["What we booked", () => go("bookings")]; }
  else if (ts.stage === "before") { say = ts.daysToGo != null && ts.daysToGo > 0 ? `${ts.daysToGo} day${ts.daysToGo === 1 ? "" : "s"} to go. Check the snow and everyone's flights.` : "Enjoy the trip! Add expenses in Costs as you go."; act = ts.daysToGo != null && ts.daysToGo > 0 ? ["Snow report", () => go("snow")] : ["Add an expense", () => go("costs")]; }
  else { say = "Welcome back. Settle up so nobody has to chase anyone."; act = ["Split the costs", () => go("costs")]; }

  return (
    <div className="journey">
      <ol className="steps4" style={{ gridTemplateColumns: `repeat(${STEPS.length},1fr)` }}>{STEPS.map((s, i) => <li key={s} className={i < stage ? "done" : i === stage ? "now" : ""}><i>{i < stage ? <Icon name="check" size={12} /> : i + 1}</i>{s}</li>)}</ol>
      <div className="next">
        <div><b>{say}</b>{store.live && pending.length > 0 && stage > 0 && <div className="hint">Waiting on {pending.map((m) => m.name).join(", ")}</div>}{stage >= 3 && ts.stage !== "after" && open.length > 0 && <div className="hint">Still open: {open.join(" · ")}</div>}</div>
        <div className="row">
          {act && <button className="btn small" type="button" onClick={act[1]}>{act[0]}</button>}
          {store.live && inviteUrl && <a className="btn ghost small" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("nudge_whatsapp", { stage })}>{store.members.length < 2 ? "Invite on WhatsApp" : "Nudge on WhatsApp"}</a>}
        </div>
      </div>
    </div>
  );
}

// Trip menu in the top bar: the captain renames, removes riders or deletes; anyone else can leave.
export default function TripMenu({ store, inline }: { store: TripStore; inline?: boolean }) {
  const isOwner = store.members.find((m) => m.id === store.meId)?.role === "owner";
  const [name, setName] = useState(store.trip.name);
  const [msg, setMsg] = useState("");
  const [dialog, ask] = useConfirm();
  const [ren, setRen] = useState<{ id: string; v: string } | null>(null);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { setName(store.trip.name); }, [store.trip.name]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!store.live || !isOwner) return null;
  const act = async (fn: () => Promise<void>, ok: string) => { setMsg(""); try { await fn(); setMsg(ok); } catch (e: any) { setMsg(e?.message || "That didn't work. Try again."); } };

  const body = (
      <>
        {isOwner ? (
          <>
            <form className="col" onSubmit={(e) => { e.preventDefault(); act(() => store.renameTrip(name), "Renamed."); }}>
              <label className="fld"><span>Trip name</span><input className="field" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
              <button className="btn ghost small" type="submit" disabled={!name.trim() || name === store.trip.name}>Rename</button>
            </form>
            <div className="fld"><span>Riders</span>
              {store.members.map((m) => (
                <div className="xrow" key={m.id}>
                  {ren?.id === m.id ? <form className="row" onSubmit={(e) => { e.preventDefault(); act(() => store.renameMember(m.id, ren.v), "Renamed."); setRen(null); }}>
                      <input className="field" value={ren.v} maxLength={40} onChange={(e) => setRen({ id: m.id, v: e.target.value })} aria-label={`New name for ${m.name}`} autoFocus />
                      <button type="submit" disabled={!ren.v.trim()}>Save</button></form>
                    : <span>{m.name}{m.role === "owner" ? <> <span className="cap-chip"><Icon name="crown" size={12} /> C</span></> : ""}{m.id === store.meId ? " · you" : ""}</span>}
                  <button type="button" aria-label={`Rename ${m.name}`} onClick={() => setRen({ id: m.id, v: m.name })}>Rename</button>
                  {m.id !== store.meId ? <button type="button" aria-label={`Make ${m.name} captain`} onClick={async () => { if (await ask({ title: `Make ${m.name} the captain?`, body: <p>They pick the resort and run the trip from now on, and you become a rider.</p>, yes: "Make captain" })) act(() => store.handCaptain(m.id), `${m.name} is the captain now.`); }}>Make captain</button> : null}
                  {m.id !== store.meId ? <button type="button" aria-label={`Remove ${m.name}`} onClick={async () => { if (await ask({ title: `Remove ${m.name} from the trip?`, body: <p>Their survey answers go too.</p>, yes: "Remove", danger: true })) act(() => store.removeMember(m.id), `${m.name} removed.`); }}>Remove</button> : null}
                </div>
              ))}
            </div>
          </>
        ) : null}
        {msg && <div className="hint" role="status">{msg}</div>}
        {dialog}
      </>
  );
  if (inline) return <div className="col tripset"><b>This trip</b>{body}</div>;
  return (
    <details className="menu" ref={ref}>
      <summary aria-label="Trip settings"><Icon name="settings" /><span className="mname">Trip</span></summary>
      <div className="pop">{body}</div>
    </details>
  );
}
