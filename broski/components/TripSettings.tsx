"use client";
import { useEffect, useRef, useState } from "react";
import { tripWeeks } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";

// The trip's journey: where the crew is, what's next for me, and a nudge for whoever we're waiting on.
export function Journey({ store, inviteUrl, go }: { store: TripStore; inviteUrl: string; go: (tab: string, setup?: boolean) => void }) {
  const d = store.trip.details;
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const owner = store.members.find((m) => m.role === "owner")?.name || "The organizer";
  const answered = new Set(store.responses.map((r) => r.userId));
  const vetoed = new Set([...Object.keys(d.vetoes || {}).filter((k) => (d.vetoes as any)[k]), ...Object.keys(d.votes || {}).filter((k) => (d.votes as any)[k]?.length)]);
  const setupDone = tripWeeks(d).length > 0 && !!d.home;
  const stage = d.locked ? 3 : d.stage === "shortlist" ? 2 : setupDone ? 1 : 0;
  const STEPS = ["Set up", "Survey", "Vote on resorts", "Lock & book"];
  const waitSurvey = store.members.filter((m) => !answered.has(m.id));
  const waitVeto = store.members.filter((m) => !vetoed.has(m.id));
  const pending = stage <= 1 ? waitSurvey : stage === 2 ? waitVeto : [];
  const text = stage <= 1 ? `Ski trip "${store.trip.name}": answer the 2-minute survey so we can pick a resort 🏂 ${inviteUrl}`
    : stage === 2 ? `Ski trip "${store.trip.name}": vote on the resort: 2 thumbs-up and 1 veto each ⛷️ ${inviteUrl}`
    : `Ski trip "${store.trip.name}" is locked in! Check flights and lodging 🎿 ${inviteUrl}`;

  let say = "", act: [string, () => void] | null = null;
  if (!store.loaded) { say = "Loading the trip…"; }
  else if (stage === 0) {
    if (isOwner) { say = "Start here: pick the weeks that could work and your home airport. Then invite the crew."; act = ["Set up the trip", () => go("survey", true)]; }
    else { say = `${owner} is picking the candidate weeks. You can answer the rest of the survey now.`; act = answered.has(store.meId || "") ? null : ["Answer the survey", () => go("survey")]; }
  } else if (stage === 1) {
    if (!answered.has(store.meId || "")) { say = "Answer the 2-minute survey. Every answer moves the ranking."; act = ["Answer the survey", () => go("survey")]; }
    else if (isOwner) { say = `${store.members.length - waitSurvey.length} of ${store.members.length} answered. When you're happy, pick 3 to 6 resorts for the crew to vote on.`; act = ["Pick resorts to vote on", () => go("rank")]; }
    else { say = `You're in. Next, ${owner} picks resorts for a vote. You can suggest one in the meantime.`; act = ["Suggest a resort", () => go("rank")]; }
  } else if (stage === 2) {
    if (!vetoed.has(store.meId || "")) { say = "The vote is open. Give 2 thumbs-up and, if you need it, 1 veto."; act = ["Vote", () => go("rank")]; }
    else if (isOwner) { say = `${vetoed.size} of ${store.members.length} have voted. Lock the leader and the week when you're ready.`; act = ["Lock the resort", () => go("rank")]; }
    else { say = `Vote in. ${owner} locks the winner and the week next.`; }
  } else { say = "The resort is locked. Next: flights, lodging and splitting costs."; act = ["Plan the travel", () => go("travel")]; }

  return (
    <div className="journey">
      <ol className="steps4">{STEPS.map((s, i) => <li key={s} className={i < stage ? "done" : i === stage ? "now" : ""}><i>{i < stage ? "✓" : i + 1}</i>{s}</li>)}</ol>
      <div className="next">
        <div><b>{say}</b>{store.live && pending.length > 0 && stage > 0 && <div className="hint">Waiting on {pending.map((m) => m.name).join(", ")}</div>}</div>
        <div className="row">
          {act && <button className="btn small" type="button" onClick={act[1]}>{act[0]}</button>}
          {store.live && inviteUrl && <a className="btn ghost small" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("nudge_whatsapp", { stage })}>{store.members.length < 2 ? "Invite on WhatsApp" : "Nudge on WhatsApp"}</a>}
        </div>
      </div>
    </div>
  );
}

// Trip menu in the top bar: the organizer renames, removes riders or deletes; anyone else can leave.
export default function TripMenu({ store }: { store: TripStore }) {
  const isOwner = store.members.find((m) => m.id === store.meId)?.role === "owner";
  const [name, setName] = useState(store.trip.name);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { setName(store.trip.name); }, [store.trip.name]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!store.live) return null;
  const act = async (fn: () => Promise<void>, ok: string) => { setMsg(""); try { await fn(); setMsg(ok); } catch (e: any) { setMsg(e?.message || "That didn't work. Try again."); } };

  return (
    <details className="menu" ref={ref}>
      <summary aria-label="Trip settings">⚙︎<span className="mname">Trip</span></summary>
      <div className="pop">
        {isOwner ? (
          <>
            <form className="col" onSubmit={(e) => { e.preventDefault(); act(() => store.renameTrip(name), "Renamed."); }}>
              <label className="fld"><span>Trip name</span><input className="field" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
              <button className="btn ghost small" type="submit" disabled={!name.trim() || name === store.trip.name}>Rename</button>
            </form>
            <div className="fld"><span>Riders</span>
              {store.members.map((m) => (
                <div className="xrow" key={m.id}><span>{m.name}{m.role === "owner" ? " (organizer)" : ""}{m.id === store.meId ? " · you" : ""}</span><span />
                  {m.id !== store.meId ? <button type="button" aria-label={`Remove ${m.name}`} onClick={() => confirm(`Remove ${m.name} from the trip? Their survey answers go too.`) && act(() => store.removeMember(m.id), `${m.name} removed.`)}>Remove</button> : <span />}
                </div>
              ))}
            </div>
            <button className="btn ghost small danger" type="button" onClick={() => confirm(`Delete "${store.trip.name}" for everyone? This can't be undone.`) && act(async () => { await store.deleteTrip(); location.href = "/"; }, "Deleted.")}>Delete trip</button>
          </>
        ) : (
          <button className="btn ghost small danger" type="button" onClick={() => confirm("Leave this trip? Your survey answers go too.") && act(async () => { await store.leaveTrip(); location.href = "/"; }, "Left.")}>Leave trip</button>
        )}
        {msg && <div className="hint" role="status">{msg}</div>}
      </div>
    </details>
  );
}
