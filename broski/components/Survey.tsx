"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { RESORTS, PRIO, PRIO_FX, SKILL, RIDE, GEAR, LODGING, NOVELTY, HOME_AIRPORTS, homeAirport, clean, eur, groupParams, rankResorts, tripWeeks, weekLabel, weekStartLabel, seasonSaturdays } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { burst } from "@/lib/burst";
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

function PrioFace({ k, v }: { k: string; v: number }) {
  const fx = PRIO_FX[k]; if (!fx) return null;
  const e = fx.r[Math.min(v - 1, fx.r.length - 1)];
  return <i className="pf" style={{ ["--s" as any]: 0.75 + v * 0.17 }} aria-hidden="true" key={e + v}>{e}</i>;
}

function HomePicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const cur = homeAirport(value);
  const [q, setQ] = useState(cur ? `${cur.city || cur.name} (${cur.code})` : "");
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return [];
    return HOME_AIRPORTS.filter((a) => a.code.toLowerCase() === t || a.city.toLowerCase().includes(t) || a.name.toLowerCase().includes(t)).slice(0, 6);
  }, [q]);
  const show = hits.length > 0 && !(cur && q === `${cur.city || cur.name} (${cur.code})`);
  return (
    <div className="q"><label htmlFor="f-home">Where does the crew fly from?</label>
      <input id="f-home" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or airport code, e.g. London or LHR" autoComplete="off" />
      {show && <div className="opts">{hits.map((a) => (
        <button key={a.code} type="button" className="btn ghost small" onClick={() => { onChange(a.code); setQ(`${a.city || a.name} (${a.code})`); }}>{a.city || a.name} ({a.code})</button>
      ))}</div>}
      <div className="hint">{cur ? "Flight costs in the ranking are estimates from this airport. Travel links to real fares once the week is set." : "Type a city or an airport code. It's used for flight cost estimates."}</div>
    </div>
  );
}

// Where this rider has skied before, so "old favourite" has something to go on.
function PastTrips({ store }: { store: TripStore }) {
  const me = store.meId || "";
  const history = store.trip.details.history || {};
  const mine = RESORTS.filter((r: any) => (history[r.id] || []).includes(me));
  const [q, setQ] = useState("");
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return [];
    return RESORTS.filter((r: any) => `${r.label} ${r.name} ${r.locality || ""}`.toLowerCase().includes(t)).slice(0, 6);
  }, [q]);
  const toggle = (id: string) => store.updateDetails((x) => {
    const h = { ...(x.history || {}) }, cur = (h[id] || []).filter((v) => v !== "been");
    h[id] = cur.includes(me) ? cur.filter((v) => v !== me) : [...cur, me];
    if (!h[id].length) delete h[id];
    return { ...x, history: h };
  });
  return (
    <div className="q"><label htmlFor="f-past">Where have you skied before?</label>
      <input id="f-past" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a resort, e.g. Ischgl or Val Thorens" autoComplete="off" />
      {hits.length > 0 && <div className="opts">{hits.map((r: any) => (
        <button key={r.id} type="button" className="btn ghost small" onClick={() => { toggle(r.id); setQ(""); }}>{(history[r.id] || []).includes(me) ? "✓ " : "+ "}{r.label}</button>
      ))}</div>}
      {mine.length > 0 && <div className="chips">{mine.map((r: any) => <button key={r.id} type="button" className="chip" onClick={() => toggle(r.id)} aria-label={`Remove ${r.label}`}>{r.label} ✕</button>)}</div>}
      <div className="hint">Saved right away. It tells the ranking what counts as new for the crew.</div>
    </div>
  );
}

export function Setup({ store, flat }: { store: TripStore; flat?: boolean }) {
  const d = store.trip.details;
  const weeks = tripWeeks(d);
  const [add, setAdd] = useState("");
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const toggle = (w: string) => save({ weeks: weeks.includes(w) ? weeks.filter((x) => x !== w) : [...weeks, w].sort() });
  const today = new Date().toISOString().slice(0, 10);
  const quick = seasonSaturdays();
  const [startOpen] = useState(!weeks.length || !d.home);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => { if (ref.current) ref.current.open = true; };
    window.addEventListener("gondola:setup", open);
    return () => window.removeEventListener("gondola:setup", open);
  }, []);
  const body = (<>
      <div className="q"><div className="lbl">Which weeks could work? The crew votes on these.</div>
        <div className="hint">Tap the start day of each week that could work, or add any date. Everyone picks their trip length in the survey.</div>
        <div className="opts">
          {[...new Set([...quick, ...weeks])].sort().map((w) => (
            <label className="opt" key={w}><input type="checkbox" checked={weeks.includes(w)} onChange={() => toggle(w)} /><span>{weekStartLabel(w)}</span></label>
          ))}
        </div>
        <div className="row">
          <input className="field" type="date" min={today} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Add a start date" />
          <button className="btn ghost small" type="button" disabled={!add || weeks.includes(add)} onClick={() => { save({ weeks: [...weeks, add].sort() }); setAdd(""); }}>Add date</button>
        </div>
      </div>
      <HomePicker value={d.home || ""} onChange={(home) => save({ home })} />
    </>);
  return (
    flat ? <div className="panel setup" id="setup">{body}</div> :
    <details className="panel setup" id="setup" ref={ref} open={startOpen || undefined}>
      <summary><b>Trip setup</b> <span className="hint">· {weeks.length ? `${weeks.length} candidate week${weeks.length === 1 ? "" : "s"}` : "no weeks yet"} · {homeAirport(d.home || "")?.code || "no home airport yet"}</span></summary>
      {body}
    </details>
  );
}

export default function Survey({ store, noSetup }: { store: TripStore; noSetup?: boolean }) {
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
    try { await store.saveAnswers(clean(a)); setStatus("Saved. The group ranking is updated."); track("survey_saved", { first: !mine, crew: store.members.length }); }
    catch { setStatus("Couldn't save. Try again."); }
  };

  const isOwner = me?.role === "owner";
  return (
    <section className="sec">
      {isOwner && !noSetup && <Setup store={store} />}
      {details.stage && details.stage !== "survey" && <div className="editing">The resort is picked. You can still change your answers; they update each resort's match.</div>}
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
                <label htmlFor={"pr-" + p.k} title={p.h}><PrioFace k={p.k} v={a.prio[p.k]} />{p.l}</label>
                <div className="sl"><input id={"pr-" + p.k} type="range" min={1} max={5} step={1} value={a.prio[p.k]}
                  onChange={(e) => {
                    const v = +e.target.value;
                    if (v > a.prio[p.k]) { const r = e.target.getBoundingClientRect(); burst(r.left + ((v - 1) / 4) * r.width, r.top, PRIO_FX[p.k]?.p || [], 2 + v); }
                    set("prio", { ...a.prio, [p.k]: v });
                  }} /></div>
                <span className="v">{a.prio[p.k]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">Which weeks work for you?</div>
            {weeks.length ? <><div className="hint">Pick every start day you could make. With {a.nights} nights, the first one is {weekLabel(weeks[0], a.nights)}.</div><Opts list={weeks.map((w) => ({ v: w, l: weekStartLabel(w), e: "📅" }))} value={a.weeks.filter((w) => weeks.includes(w))} multi onChange={(v) => set("weeks", v)} /></>
              : <div className="hint">{isOwner ? "Pick a few candidate weeks in Trip setup above, and they'll show up here for everyone." : "The captain hasn't picked dates yet. Answer the rest now and come back to vote on weeks."}</div>}</div>
          <div className="q"><label htmlFor="f-nights">Trip length</label>
            <select id="f-nights" className="field" value={a.nights} onChange={(e) => set("nights", +e.target.value)}>
              {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} nights</option>)}</select></div>
          <div className="q"><div className="lbl">Where should we sleep?</div><Opts list={LODGING} value={a.lodging} onChange={(v) => set("lodging", v)} /></div>
          <PastTrips store={store} />
          <div className="q"><div className="lbl">New place or an old favourite?</div><Opts list={NOVELTY} value={a.novelty} onChange={(v) => set("novelty", v)} /></div>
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
