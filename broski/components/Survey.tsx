"use client";
import Icon from "./Icon";
import Select from "./Select";
import { useEffect, useMemo, useRef, useState } from "react";
import { AirportPicker } from "./AirportPicker";
import { WindowPicker, AvailPicker } from "./DatePicker";
import { RESORTS, PRIO, PRIO_FX, SKILL, RIDE, GEAR, LODGING, NOVELTY, clean, eur, toEur, fromEur, displayCurrency, CUR_SYMBOL, hasWindow, windowLabel, windowDays, windowMonths, overlap, stretchLabel, hasAvail } from "@/lib/engine";
import { logEvent } from "@/lib/events";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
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
            <span>{o.e ? <i className="e"><Icon name={o.e} size={18} /></i> : null}{o.l}</span>
          </label>
        );
      })}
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
        <button key={r.id} type="button" className="btn ghost small" onClick={() => { toggle(r.id); setQ(""); }}><Icon name={(history[r.id] || []).includes(me) ? "check" : "sparkles"} size={14} /> {r.label}</button>
      ))}</div>}
      {mine.length > 0 && <div className="chips">{mine.map((r: any) => <button key={r.id} type="button" className="chip" onClick={() => toggle(r.id)} aria-label={`Remove ${r.label}`}>{r.label} <Icon name="x" size={14} /></button>)}</div>}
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
// What matters, as one slider per priority (1 to 5), the same in the first survey and when editing.
// Every rider weighs all seven, so the ranking hears a lot from each of them.
const LEVEL = ["Don't care", "A little", "Matters", "A lot", "Must have"];
function PrioSliders({ value, onChange }: { value: Record<string, number>; onChange: (v: Record<string, number>) => void }) {
  return (
    <div className="prio2">
      {PRIO.map((p: any) => {
        const v = value[p.k] || 3;
        const fx = PRIO_FX[p.k]?.r || [];
        return (
          <div className="pr2" key={p.k}>
            <label htmlFor={"pr-" + p.k}><i aria-hidden className={`pr2-i l${v}`}>{fx[0] ? <Icon name={fx[0]} size={18} /> : null}</i><b>{p.l}</b>{p.h && <small>{p.h}</small>}</label>
            <input id={"pr-" + p.k} type="range" min={1} max={5} step={1} value={v} aria-valuetext={LEVEL[v - 1]} onChange={(e) => onChange({ ...value, [p.k]: +e.target.value })} />
            <span className={`pr2-v l${v}`}>{LEVEL[v - 1]}</span>
          </div>
        );
      })}
    </div>
  );
}

// The budget is typed in the rider's own currency (with + and − for quick changes) and kept in euros.
function Budget({ eurValue, onChange, id }: { eurValue: number; onChange: (eurs: number) => void; id?: string }) {
  const { cur } = displayCurrency();
  const sym = (CUR_SYMBOL as Record<string, string>)[cur] || "€";
  const stepBy = cur === "ILS" ? 500 : 100;
  const shown = Math.round(fromEur(eurValue) / 10) * 10;
  const [txt, setTxt] = useState(String(shown));
  useEffect(() => { setTxt(String(Math.round(fromEur(eurValue) / 10) * 10)); }, [eurValue, cur]);
  const commit = (v: number) => { const e = Math.min(10000, Math.max(300, Math.round(toEur(v)))); onChange(e); };
  return (
    <div className="budget">
      <button type="button" aria-label="Less" onClick={() => commit(shown - stepBy)}>−</button>
      <label className="bud-in"><span aria-hidden>{sym.trim()}</span>
        <input id={id} className="field" type="number" inputMode="numeric" min={0} step={stepBy} value={txt} aria-label={`Budget in ${cur}`}
          onChange={(e) => setTxt(e.target.value)} onBlur={() => { const v = parseFloat(txt); if (v > 0) commit(v); else setTxt(String(shown)); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></label>
      <button type="button" aria-label="More" onClick={() => commit(shown + stepBy)}>+</button>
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
            {o.e && <i><Icon name={o.e} size={26} /></i>}<span>{o.l}</span>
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
  const [i, setI] = useState(0);
  // The captain names the trip as the first step of setting it up (it starts with a stand-in name).
  const isOwner = me?.role === "owner";
  const standIn = /^(.+'s ski trip|Ski trip)$/.test(store.trip.name);
  const [tripName, setTripName] = useState(standIn ? "" : store.trip.name);
  // Kept for the whole flow: saving the name sets details.named, and dropping the step then would skip the next one.
  const [askName] = useState(() => isOwner && !details.named);
  const [askMe] = useState(() => !me?.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const hasDates = hasWindow(details) || wmonths.length > 0;
  const steps: { t: string; ok: boolean; body: React.ReactNode; save?: () => Promise<void> }[] = [
    ...(askName ? [{ t: "Name your trip", ok: !!tripName.trim(), save: async () => { if (tripName.trim() !== store.trip.name) await store.renameTrip(tripName.trim()); await store.updateDetails((x) => ({ ...x, named: true })); },
      body: <><input className="field big" autoFocus value={tripName} maxLength={80} onChange={(e) => setTripName(e.target.value)} placeholder="e.g. Alps 2027 with the boys" /></> }] : []),
    ...(askMe ? [{ t: "What's your name?", ok: !!a.name.trim(), body: <input className="field big" autoFocus value={a.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="Your name" /> }] : []),
    // After the lock the resort and dates are set: a rider who joins late skips the dates and nights.
    ...(hasDates && !details.locked ? [{ t: "When are you free?", ok: hasAvail(a.avail), body: <><AvailPicker months={wmonths} allowed={(day) => wdays.has(day)} value={a.avail} onChange={(v) => set("avail", v)} /><Overlap store={store} a={a} /></> }] : []),
    ...(details.locked ? [] : [{ t: "How many nights?", ok: true, body: <Stepper value={a.nights} min={2} max={10} step={1} fmt={(v) => `${v} nights`} onChange={(v) => set("nights", v)} /> }]),
    { t: "Your budget, all in", ok: true, body: <><Budget eurValue={a.budget} onChange={(v) => set("budget", v)} /><p className="flow-sub">Per person: flights, lodging, pass and food</p></> },
    { t: "Your level", ok: true, body: <Tiles list={SKILL} value={a.skill} onChange={(v) => set("skill", v)} /> },
    { t: "Ski or board?", ok: true, body: <><Tiles list={RIDE} value={a.ride} onChange={(v) => set("ride", v)} /><div className="flow-gap" /><Tiles list={GEAR} value={a.gear} onChange={(v) => set("gear", v)} /></> },
    { t: "How much does each matter?", ok: true, body: <><PrioSliders value={a.prio} onChange={(v) => set("prio", v)} /><p className="flow-sub">Slide each one. The ranking weighs everyone&apos;s answers.</p></> },
    // Where to sleep and somewhere new only steer the ranking, so they're skipped once the resort is locked.
    ...(details.locked ? [] : [
      { t: "Where to sleep?", ok: a.lodging.length > 0, body: <Tiles multi list={LODGING} value={a.lodging} onChange={(v) => set("lodging", v)} /> },
      { t: "Somewhere new?", ok: true, body: <Tiles list={NOVELTY} value={a.novelty} onChange={(v) => set("novelty", v)} /> },
    ]),
  ];
  const last = i === steps.length - 1;
  const toTop = () => requestAnimationFrame(() => document.querySelector(".flow")?.scrollIntoView({ block: "start" }));
  const s = steps[Math.min(i, steps.length - 1)];
  const finish = async () => {
    setBusy(true); setErr("");
    try { await store.saveAnswers(clean({ ...a, weeks: [] })); track("survey_saved", { first: true, crew: store.members.length }); logEvent(store, "answered", {}); }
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
        <div className="main"><button type="button" className="btn" disabled={!s.ok || busy} onClick={async () => { if (s.save) { try { await s.save(); } catch { setErr("Couldn't save the name. Try again."); return; } } if (last) finish(); else { setI(i + 1); toTop(); } }}>{last ? (busy ? "Saving…" : "Done") : "Next"}</button></div>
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
    const x: any = clean(a), y: any = clean(mine); ["name", "likes", "dislikes", "veto"].forEach((k) => { delete x[k]; delete y[k]; });
    return JSON.stringify(x) !== JSON.stringify(y);
  }, [a, mine]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!a.name.trim()) { setStatus("Add your name first."); return; }
    setStatus("Saving…");
    try { await store.saveAnswers(clean({ ...a, weeks: [], likes: mine?.likes ?? a.likes, dislikes: mine?.dislikes ?? a.dislikes, veto: mine?.veto ?? a.veto, ...(mine?.cantGo ? { cantGo: mine.cantGo } : {}) })); setStatus("Saved. The group ranking is updated."); track("survey_saved", { first: !mine, crew: store.members.length }); }
    catch { setStatus("Couldn't save. Try again."); }
  };

  const isOwner = me?.role === "owner";
  return (
    <section className="sec">
      <form className="sec" onSubmit={save} noValidate>
        <div className="panel">
          <div className="q"><label htmlFor="f-name">Your name</label>
            <input id="f-name" className="field" value={a.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="How the crew knows you" /></div>
          <div className="q"><label htmlFor="f-budget">All-in budget per person</label>
            <Budget id="f-budget" eurValue={a.budget} onChange={(v) => set("budget", v)} /></div>
          <div className="q"><div className="lbl">Your level</div><Opts list={SKILL} value={a.skill} onChange={(v) => set("skill", v)} /></div>
          <div className="q"><div className="lbl">Ski or snowboard?</div><Opts list={RIDE} value={a.ride} onChange={(v) => set("ride", v)} /></div>
          <div className="q"><div className="lbl">Gear</div><Opts list={GEAR} value={a.gear} onChange={(v) => set("gear", v)} /></div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">How much does each matter?</div>
            <PrioSliders value={a.prio} onChange={(v) => set("prio", v)} /></div>
        </div>
        <div className="panel">
          <div className="q"><div className="lbl">When can you go?</div>
            {hasWindow(details) || wmonths.length ? <>
              <AvailPicker months={wmonths} allowed={(day) => wdays.has(day)} value={a.avail} onChange={(v) => set("avail", v)} />
              <Overlap store={store} a={a} />
            </> : <div className="hint">No dates left in the window. Ask the captain to pick new dates.</div>}
          </div>
          <div className="q"><label htmlFor="f-nights">Trip length</label>
            <Select id="f-nights" label="Nights" value={a.nights} onChange={(v) => set("nights", +v)} options={[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ value: n, label: `${n} nights` }))} /></div>
          <div className="q"><div className="lbl">Where should we sleep?</div><Opts list={LODGING} value={a.lodging} multi onChange={(v) => set("lodging", v.length ? v : a.lodging)} /></div>
          <PastTrips store={store} />
          <div className="q"><div className="lbl">New place or an old favourite?</div><Opts list={NOVELTY} value={a.novelty} onChange={(v) => set("novelty", v)} /></div>
        </div>

        <div className="row">
          <button className="btn" type="submit" disabled={!!mine && !dirty}>{mine ? (dirty ? "Update my answers" : "Saved") : "Save my answers"}</button>
          <span className="hint">{status}</span>
        </div>
      </form>
    </section>
  );
}
