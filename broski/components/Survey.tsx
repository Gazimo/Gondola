"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AirportPicker } from "./AirportPicker";
import { WindowPicker, AvailPicker } from "./DatePicker";
import { RESORTS, PRIO, PRIO_FX, SKILL, RIDE, GEAR, LODGING, NOVELTY, HOME_AIRPORTS, homeAirport, clean, eur, groupParams, rankResorts, tripWeeks, weekLabel, weekStartLabel, hasWindow, windowLabel, windowDays, windowMonths, overlap, stretchLabel, hasAvail } from "@/lib/engine";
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

export function HomePicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const cur = homeAirport(value);
  return (
    <div className="q"><label htmlFor="f-home">Where does the crew fly from?</label>
      <AirportPicker id="f-home" value={value} onChange={(c) => c && onChange(c)} />
      <div className="hint">{cur ? "Flight costs in the ranking are estimates from this airport. Travel links to real fares once the week is set." : "Type a city or an airport code. It's used for flight cost estimates."}</div>
    </div>
  );
}

// Where the crew's free dates overlap, with this rider's unsaved answer in.
function Overlap({ store, a }: { store: TripStore; a: Answers }) {
  const details = store.trip.details;
  const list = useMemo(() => {
    const others = store.responses.filter((r) => r.userId !== store.meId);
    const all = [...others, { ...clean(a), userId: store.meId || "me" }];
    const nights = Math.round(all.reduce((s, r) => s + (+r.nights || 4), 0) / all.length);
    return { rows: overlap(all, details, nights).slice(0, 3), n: all.filter((r) => hasAvail(r.avail)).length };
  }, [store.responses, store.meId, details, a]);
  if (!list.rows.length || list.n < 2) return null;
  const max = list.rows[0].count;
  return (
    <div className="olap" aria-label="Where the crew overlaps">
      <div className="lbl">Where the crew overlaps</div>
      {list.rows.map((s) => (
        <div className="olap-row" key={s.from}><span>{stretchLabel(s)}</span><i style={{ width: `${Math.round((s.count / Math.max(1, list.n)) * 100)}%`, opacity: s.count === max ? 1 : 0.55 }} /><em>{s.count} of {list.n}</em></div>
      ))}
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
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const set = hasWindow(d);
  const [startOpen] = useState(!set);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => { if (ref.current) ref.current.open = true; };
    window.addEventListener("gondola:setup", open);
    return () => window.removeEventListener("gondola:setup", open);
  }, []);
  const body = (<>
      <div className="q">{!flat && <div className="lbl">When could the trip happen?</div>}
        <WindowPicker value={d.window || {}} onChange={(w) => save({ window: w })} />
      </div>
    </>);
  return (
    flat ? <div className="panel setup" id="setup">{body}</div> :
    <details className="panel setup" id="setup" ref={ref} open={startOpen || undefined}>
      <summary><b>Trip dates</b> <span className="hint">· {windowLabel(d) || "no dates yet"}</span></summary>
      {body}
    </details>
  );
}

// First answers come one question per screen, like a booking app: big choices, a progress bar,
// Back and Next. Once saved, the full form below is there to change anything.
function Stepper({ value, onChange, min, max, step, fmt }: { value: number; onChange: (v: number) => void; min: number; max: number; step: number; fmt: (v: number) => string }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Less" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <b>{fmt(value)}</b>
      <button type="button" aria-label="More" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}
function Tiles({ list, value, onChange, multi, max }: { list: any[]; value: any; onChange: (v: any) => void; multi?: boolean; max?: number }) {
  return (
    <div className="tiles">
      {list.map((o) => {
        const on = multi ? (value as any[]).includes(o.v) : value === o.v;
        const full = multi && max && !on && (value as any[]).length >= max;
        return (
          <button type="button" key={String(o.v)} className={"tile" + (on ? " on" : "")} aria-pressed={on} disabled={!!full}
            onClick={() => onChange(multi ? (on ? value.filter((x: any) => x !== o.v) : [...value, o.v]) : o.v)}>
            {o.e && <i>{o.e}</i>}<span>{o.l}</span>
          </button>
        );
      })}
    </div>
  );
}

function SurveyFlow({ store, onBack }: { store: TripStore; onBack?: () => void }) {
  const me = store.members.find((m) => m.id === store.meId);
  const details = store.trip.details;
  const wdays = useMemo(() => new Set(windowDays(details)), [details]);
  const wmonths = useMemo(() => windowMonths(details), [details]);
  const [a, setA] = useState<Answers>(() => clean({ name: me?.name || "", avail: { ranges: [], months: [] } } as any));
  const set = (k: keyof Answers, v: any) => setA((x) => ({ ...x, [k]: v }));
  const topPrio = PRIO.filter((p: any) => a.prio[p.k] >= 5).map((p: any) => p.k);
  const setTop = (keys: string[]) => set("prio", Object.fromEntries(PRIO.map((p: any) => [p.k, keys.includes(p.k) ? 5 : 2])));
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const hasDates = hasWindow(details) || wmonths.length > 0;
  const steps: { t: string; ok: boolean; body: React.ReactNode }[] = [
    ...(!me?.name ? [{ t: "What's your name?", ok: !!a.name.trim(), body: <input className="field big" autoFocus value={a.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="Your name" /> }] : []),
    ...(hasDates ? [{ t: "When are you free?", ok: hasAvail(a.avail), body: <><AvailPicker months={wmonths} allowed={(day) => wdays.has(day)} value={a.avail} onChange={(v) => set("avail", v)} /><Overlap store={store} a={a} /></> }] : []),
    { t: "How many nights?", ok: true, body: <Stepper value={a.nights} min={3} max={6} step={1} fmt={(v) => `${v} nights`} onChange={(v) => set("nights", v)} /> },
    { t: "Your budget, all in", ok: true, body: <><Stepper value={a.budget} min={1000} max={5000} step={100} fmt={eur} onChange={(v) => set("budget", v)} /><p className="flow-sub">Flights, lodging, pass and food</p></> },
    { t: "Your level", ok: true, body: <Tiles list={SKILL} value={a.skill} onChange={(v) => set("skill", v)} /> },
    { t: "Ski or board?", ok: true, body: <><Tiles list={RIDE} value={a.ride} onChange={(v) => set("ride", v)} /><div className="flow-gap" /><Tiles list={GEAR} value={a.gear} onChange={(v) => set("gear", v)} /></> },
    { t: "What matters most?", ok: topPrio.length > 0, body: <><Tiles multi max={3} list={PRIO.map((p: any) => ({ v: p.k, l: p.l, e: PRIO_FX[p.k]?.r.slice(-1)[0] }))} value={topPrio} onChange={setTop} /><p className="flow-sub">Pick up to 3</p></> },
    { t: "Where to sleep?", ok: a.lodging.length > 0, body: <Tiles multi list={LODGING} value={a.lodging} onChange={(v) => set("lodging", v)} /> },
    { t: "Somewhere new?", ok: true, body: <Tiles list={NOVELTY} value={a.novelty} onChange={(v) => set("novelty", v)} /> },
  ];
  const last = i === steps.length - 1;
  const toTop = () => requestAnimationFrame(() => document.querySelector(".flow")?.scrollIntoView({ block: "start" }));
  const s = steps[Math.min(i, steps.length - 1)];
  const finish = async () => {
    setBusy(true); setErr("");
    try { await store.saveAnswers(clean({ ...a, weeks: [] })); track("survey_saved", { first: true, crew: store.members.length }); }
    catch { setErr("Couldn't save. Try again."); setBusy(false); }
  };
  return (
    <section className="flow" style={{ scrollMarginTop: 72 }}>
      <div className="flow-bar" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
      <h3 className="flow-t">{s.t}</h3>
      <div className="flow-body">{s.body}</div>
      {err && <p className="hint">{err}</p>}
      <div className="actbar flow-nav"><div className="in">
        {(i > 0 || onBack) && <button type="button" className="btn ghost back" onClick={() => { if (i > 0) { setI(i - 1); toTop(); } else onBack?.(); }}>‹ Back</button>}
        <div className="main"><button type="button" className="btn" disabled={!s.ok || busy} onClick={() => { if (last) finish(); else { setI(i + 1); toTop(); } }}>{last ? (busy ? "Saving…" : "Done") : "Next"}</button></div>
      </div></div>
    </section>
  );
}

export default function Survey({ store, noSetup, onBack }: { store: TripStore; noSetup?: boolean; onBack?: () => void }) {
  const mine = store.responses.find((r) => r.userId === store.meId);
  if (!mine && store.meId) return <SurveyFlow store={store} onBack={onBack} />;
  return <SurveyForm store={store} noSetup={noSetup} mine={mine} />;
}

function SurveyForm({ store, noSetup, mine }: { store: TripStore; noSetup?: boolean; mine?: Answers & { userId: string } }) {
  const me = store.members.find((m) => m.id === store.meId);
  const details = store.trip.details;
  const wdays = useMemo(() => new Set(windowDays(details)), [details]);
  const wmonths = useMemo(() => windowMonths(details), [details]);
  const [a, setA] = useState<Answers>(() => clean(mine || { name: me?.name || "", avail: { ranges: [], months: [] } }));
  useEffect(() => { if (!mine && me?.name) setA((x) => (x.name ? x : { ...x, name: me.name })); }, [mine, me?.name]);
  const [status, setStatus] = useState("");
  const set = (k: keyof Answers, v: any) => setA((x) => ({ ...x, [k]: v }));

  const dirty = useMemo(() => {
    if (!mine) return true;
    const x: any = clean(a), y: any = clean(mine); ["name", "likes", "veto"].forEach((k) => { delete x[k]; delete y[k]; });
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
    try { await store.saveAnswers(clean({ ...a, weeks: [], likes: mine?.likes ?? a.likes, veto: mine?.veto ?? a.veto })); setStatus("Saved. The group ranking is updated."); track("survey_saved", { first: !mine, crew: store.members.length }); }
    catch { setStatus("Couldn't save. Try again."); }
  };

  const isOwner = me?.role === "owner";
  return (
    <section className="sec">
      {isOwner && !noSetup && <Setup store={store} />}
      <form className="sec" onSubmit={save} noValidate>
        <div className="panel">
          <div className="q"><label htmlFor="f-name">Your name</label>
            <input id="f-name" className="field" value={a.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="How the crew knows you" /></div>
          <div className="q"><label htmlFor="f-budget">All-in budget per person</label>
            <input id="f-budget" type="range" min={1000} max={5000} step={50} value={a.budget} onChange={(e) => set("budget", +e.target.value)} />
            <div className="hint"><b className="money">{eur(a.budget)}</b></div></div>
          <div className="q"><div className="lbl">Your level</div><Opts list={SKILL} value={a.skill} onChange={(v) => set("skill", v)} /></div>
          <div className="q"><div className="lbl">Ski or snowboard?</div><Opts list={RIDE} value={a.ride} onChange={(v) => set("ride", v)} /></div>
          <div className="q"><div className="lbl">Gear</div><Opts list={GEAR} value={a.gear} onChange={(v) => set("gear", v)} /></div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">How much does each matter?</div></div>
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
          <div className="q"><div className="lbl">When can you go?</div>
            {hasWindow(details) || wmonths.length ? <>
              <div className="hint">{hasWindow(details) ? `Inside ${store.members.find((m) => m.role === "owner")?.name || "the captain"}'s window: ${windowLabel(details)}.` : "Mark the dates you're free this season."}</div>
              <AvailPicker months={wmonths} allowed={(day) => wdays.has(day)} value={a.avail} onChange={(v) => set("avail", v)} />
              <Overlap store={store} a={a} />
            </> : <div className="hint">No dates left in the window. Ask the captain to pick new dates.</div>}
          </div>
          <div className="q"><label htmlFor="f-nights">Trip length</label>
            <select id="f-nights" className="field" value={a.nights} onChange={(e) => set("nights", +e.target.value)}>
              {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} nights</option>)}</select></div>
          <div className="q"><div className="lbl">Where should we sleep?</div><Opts list={LODGING} value={a.lodging} multi onChange={(v) => set("lodging", v.length ? v : a.lodging)} /></div>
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
