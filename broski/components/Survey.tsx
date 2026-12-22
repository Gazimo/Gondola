"use client";
import { useEffect, useMemo, useState } from "react";
import { PRIO, SKILL, RIDE, GEAR, LODGING, NOVELTY, HOME_AIRPORTS, homeAirport, clean, eur, groupParams, rankResorts, tripWeeks, weekLabel, seasonSaturdays } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import type { Answers } from "@/lib/types";

function Opts({ list, value, onChange, multi }: { list: any[]; value: any; onChange: (v: any) => void; multi?: boolean }) {
  return (
    <div className="opts">
      {list.map((o) => {
        const on = multi ? (value as any[]).includes(o.v) : value === o.v;
        return (
          <label className="opt" key={String(o.v)}>
            <input type={multi ? "checkbox" : "radio"} checked={on}
              onChange={() => onChange(multi ? (on ? value.filter((x: any) => x !== o.v) : [...value, o.v]) : o.v)} />
            <span>{o.e ? <i className="e">{o.e}</i> : null}{o.l}</span>
          </label>
        );
      })}
    </div>
  );
}

function HomePicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const cur = homeAirport(value);
  const [q, setQ] = useState(cur ? `${cur.city || cur.name} (${cur.code})` : value);
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return [];
    return HOME_AIRPORTS.filter((a) => a.code.toLowerCase() === t || a.city.toLowerCase().includes(t) || a.name.toLowerCase().includes(t)).slice(0, 6);
  }, [q]);
  const show = hits.length > 0 && !(cur && q === `${cur.city || cur.name} (${cur.code})`);
  return (
    <div className="q"><label htmlFor="f-home">Home airport (for flight estimates)</label>
      <input id="f-home" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or airport code, e.g. London or LHR" autoComplete="off" />
      {show && <div className="opts">{hits.map((a) => (
        <button key={a.code} type="button" className="btn ghost small" onClick={() => { onChange(a.code); setQ(`${a.city || a.name} (${a.code})`); }}>{a.city || a.name} ({a.code})</button>
      ))}</div>}
      <div className="hint">Fares from Tel Aviv come from a price table. From anywhere else they&apos;re estimated from distance. Real fares go in Travel.</div>
    </div>
  );
}

function Setup({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const weeks = tripWeeks(d);
  const [add, setAdd] = useState("");
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const toggle = (w: string) => save({ weeks: weeks.includes(w) ? weeks.filter((x) => x !== w) : [...weeks, w].sort() });
  const today = new Date().toISOString().slice(0, 10);
  const quick = seasonSaturdays();
  const [startOpen] = useState(!weeks.length);
  return (
    <details className="panel" open={startOpen || undefined}>
      <summary><b>Trip setup</b> <span className="hint">· {weeks.length ? `${weeks.length} candidate week${weeks.length === 1 ? "" : "s"}` : "pick the candidate weeks first"} · home airport</span></summary>
      <div className="q"><div className="lbl">Which weeks could work? The crew votes on these.</div>
        <div className="hint">Tap a few Saturdays, or add any start date.</div>
        <div className="opts">
          {[...new Set([...quick, ...weeks])].sort().map((w) => (
            <label className="opt" key={w}><input type="checkbox" checked={weeks.includes(w)} onChange={() => toggle(w)} /><span>{weekLabel(w, 7)}</span></label>
          ))}
        </div>
        <div className="row">
          <input className="field" type="date" min={today} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Add a start date" />
          <button className="btn ghost small" type="button" disabled={!add || weeks.includes(add)} onClick={() => { save({ weeks: [...weeks, add].sort() }); setAdd(""); }}>Add date</button>
        </div>
      </div>
      <HomePicker value={d.home || "TLV"} onChange={(home) => save({ home })} />
    </details>
  );
}

export default function Survey({ store }: { store: TripStore }) {
  const mine = store.responses.find((r) => r.userId === store.meId);
  const me = store.members.find((m) => m.id === store.meId);
  const details = store.trip.details;
  const weeks = tripWeeks(details);
  const [a, setA] = useState<Answers>(() => clean(mine || { name: me?.name || "" }));
  useEffect(() => { if (!mine && me?.name) setA((x) => (x.name ? x : { ...x, name: me.name })); }, [mine, me?.name]);
  const [status, setStatus] = useState("");
  const set = (k: keyof Answers, v: any) => setA((x) => ({ ...x, [k]: v }));

  const dirty = useMemo(() => {
    if (!mine) return true;
    const x = clean(a), y = clean(mine); delete (x as any).name; delete (y as any).name;
    return JSON.stringify(x) !== JSON.stringify(y);
  }, [a, mine]);

  const preview = useMemo(() => {
    const others = store.responses.filter((r) => r.userId !== store.meId);
    const base = rankResorts(groupParams(store.responses, details), details);
    const next = rankResorts(groupParams([...others, clean(a)], details), details);
    const pos: Record<string, { i: number; score: number }> = {};
    base.forEach((x: any, i: number) => (pos[x.r.id] = { i, score: x.score }));
    return next.slice(0, 5).map((x: any, i: number) => ({ ...x, mv: pos[x.r.id] ? pos[x.r.id].i - i : 0, ds: pos[x.r.id] ? x.score - pos[x.r.id].score : 0 }));
  }, [a, store.responses, store.meId, details]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!a.name.trim()) { setStatus("Add your name first."); return; }
    setStatus("Saving…");
    try { await store.saveAnswers(clean(a)); setStatus("Saved. The group ranking is updated."); }
    catch { setStatus("Couldn't save. Try again."); }
  };

  const isOwner = me?.role === "owner";
  return (
    <section className="sec">
      {isOwner && <Setup store={store} />}
      {details.stage && details.stage !== "survey" && <div className="editing">The shortlist is out. You can still change your answers; they move the order inside the shortlist.</div>}
      {mine && <div className="editing">✏️ <b>Your saved answers.</b> Tweak anything, watch the preview, then hit <b>Update</b>.</div>}
      <form className="sec" onSubmit={save} noValidate>
        <div className="panel">
          <div className="q"><label htmlFor="f-name">Your name</label>
            <input id="f-name" className="field" value={a.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="How the crew knows you" /></div>
          <div className="q"><label htmlFor="f-budget">All-in budget per person</label>
            <input id="f-budget" type="range" min={1000} max={5000} step={50} value={a.budget} onChange={(e) => set("budget", +e.target.value)} />
            <div className="hint">Flights, lodging, pass, rental and food: <b className="money">{eur(a.budget)}</b></div></div>
          <div className="q"><div className="lbl">Your level</div><Opts list={SKILL} value={a.skill} onChange={(v) => set("skill", v)} /></div>
          <div className="q"><div className="lbl">Ski or snowboard?</div><Opts list={RIDE} value={a.ride} onChange={(v) => set("ride", v)} /></div>
          <div className="q"><div className="lbl">Gear</div><Opts list={GEAR} value={a.gear} onChange={(v) => set("gear", v)} /></div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">How much does each of these matter?</div><div className="hint">1 = don&apos;t care, 5 = deal-breaker. Each one is scored from measured data.</div></div>
          <div className="prio">
            {PRIO.map((p: any) => (
              <div key={p.k} style={{ display: "contents" }}>
                <label htmlFor={"pr-" + p.k} title={p.h}>{p.l}</label>
                <div className="sl"><input id={"pr-" + p.k} type="range" min={1} max={5} step={1} value={a.prio[p.k]} onChange={(e) => set("prio", { ...a.prio, [p.k]: +e.target.value })} /></div>
                <span className="v">{a.prio[p.k]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">Which weeks work for you?</div>
            {weeks.length ? <Opts list={weeks.map((w) => ({ v: w, l: weekLabel(w, a.nights), e: "📅" }))} value={a.weeks.filter((w) => weeks.includes(w))} multi onChange={(v) => set("weeks", v)} />
              : <div className="hint">{isOwner ? "Pick a few candidate weeks in Trip setup above, and they'll show up here for everyone." : "The organizer hasn't picked dates yet. Answer the rest now and come back to vote on weeks."}</div>}</div>
          <div className="q"><label htmlFor="f-nights">Trip length</label>
            <select id="f-nights" className="field" value={a.nights} onChange={(e) => set("nights", +e.target.value)}>
              {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} nights</option>)}</select></div>
          <div className="q"><div className="lbl">Where should we sleep?</div><Opts list={LODGING} value={a.lodging} onChange={(v) => set("lodging", v)} /></div>
          <div className="q"><div className="lbl">New place or an old favourite?</div><Opts list={NOVELTY} value={a.novelty} onChange={(v) => set("novelty", v)} />
            <div className="hint">Mark where the crew has been in the Resorts tab.</div></div>
        </div>

        <aside className={"impact" + (dirty ? " dirty" : "")} aria-live="polite">
          <div className="imp-h"><span className="imp-t">📊 Your impact on the ranking</span>
            <span className="imp-s">{!store.responses.length ? "First answer sets the ranking" : mine ? (dirty ? "Preview · not saved yet" : "Matches your saved answers") : "Preview · save to add your vote"}</span></div>
          <ol className="imp-list">
            {preview.map((x: any, i: number) => (
              <li key={x.r.id}><span className="hint">#{i + 1}</span>{" "}
                {x.mv > 0 ? <span className="up">▲{x.mv}</span> : x.mv < 0 ? <span className="dn">▼{-x.mv}</span> : <span className="eq">–</span>}
                <b>{x.r.label}</b>{x.score} pts{x.ds ? <span className={x.ds > 0 ? "up" : "dn"}> {x.ds > 0 ? "+" : ""}{x.ds}</span> : null}</li>
            ))}
          </ol>
        </aside>
        <div className="row">
          <button className="btn" type="submit" disabled={!!mine && !dirty}>{mine ? (dirty ? "Update my answers" : "Saved ✓") : "Save my answers"}</button>
          <span className="hint">{status}</span>
        </div>
      </form>
    </section>
  );
}
