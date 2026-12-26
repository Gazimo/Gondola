"use client";
import { useEffect, useMemo, useState } from "react";
import { byId, groupParams, rankResorts, RESORTS } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { conditions } from "@/lib/snow";

type Day = { t: string; snow: number; hi: number; lo: number; code: number | null; wind: number | null; rain: number; freeze: number | null };
type Spot = { id: string; el: number; depth: number | null; temp: number | null; code?: number | null; today?: string | null; days: Day[] };

// WMO weather codes to a small picture.
const sky = (c: number | null | undefined) => c == null ? "" : c >= 71 && c <= 86 ? "❄️" : c >= 95 ? "⛈️" : c >= 51 ? "🌧️" : c >= 45 ? "🌫️" : c === 3 ? "☁️" : c >= 1 ? "⛅" : "☀️";
const sum = (ds: Day[]) => Math.round(ds.reduce((a, d) => a + (d.snow || 0), 0));
const MAX = 6, MAX_ADDED = 3;

export default function Snow({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const locked = d.locked;
  const ranked = useMemo(() => {
    const top = d.shortlist?.length ? d.shortlist : rankResorts(groupParams(store.responses, d), d).map((x: any) => x.r.id);
    return [...new Set([locked, ...top].filter(Boolean))] as string[];
  }, [store.responses, locked, d]);

  // Resorts a rider added to compare, newest first, kept in this browser.
  const key = `gondola-snow:${store.trip.id}`;
  const [added, setAdded] = useState<string[]>([]);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(key) || "[]"); if (Array.isArray(v)) setAdded(v.filter((x) => byId(x)).slice(0, MAX_ADDED)); } catch {} }, [key]);
  const keep = (v: string[]) => { setAdded(v); try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  const add = (id: string) => { if (id) { keep([id, ...added.filter((x) => x !== id)].slice(0, MAX_ADDED)); setShown((v) => [...(v || []), id]); } };
  // Only the main resort opens in full. Others open when someone taps them to compare.
  const [shown, setShown] = useState<string[] | null>(null);
  const remove = (id: string) => keep(added.filter((x) => x !== id));

  // Order on screen: the locked resort, then what you added (newest first), then the crew's top resorts.
  const ids = useMemo(() => [...new Set([locked, ...added, ...ranked].filter(Boolean) as string[])].slice(0, MAX), [ranked, added, locked]);
  const [data, setData] = useState<{ at: string; spots: Spot[] } | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setErr(false);
    fetch(`/api/snow?ids=${ids.join(",")}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ids.join(",")]); // eslint-disable-line

  const label = (id: string) => byId(id)?.label || id;
  const wd = (t: string) => new Date(t + "T12:00").toLocaleDateString("en-GB", { weekday: "short" });
  const spots = ids.map((id) => data?.spots.find((s) => s.id === id)).filter(Boolean) as Spot[];
  const split = (sp: Spot) => {
    const today = sp.today || sp.days[3]?.t || "";
    return { past: sp.days.filter((x) => x.t < today), next: sp.days.filter((x) => x.t >= today) };
  };
  const options = useMemo(() => [...RESORTS].filter((r: any) => !ids.includes(r.id)).sort((a: any, b: any) => a.label.localeCompare(b.label)), [ids]);
  const open = shown ?? (ids[0] ? [ids[0]] : []);
  const toggle = (id: string) => setShown(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]);
  const most = spots.map((sp) => ({ sp, n: sum(split(sp).next) })).sort((a, b) => b.n - a.n)[0];

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <p className="lede" style={{ margin: 0 }}>Snow on the mountain right now, and what&apos;s coming in the next 7 days{most && most.n >= 10 ? <>. Most new snow ahead: <b>{label(most.sp.id)}</b>, {most.n} cm.</> : "."}</p>
        <select className="field compact" value="" onChange={(e) => add(e.target.value)} aria-label="Compare another resort" disabled={added.length >= MAX_ADDED}>
          <option value="">{added.length >= MAX_ADDED ? "Remove one to add another" : "Compare another resort…"}</option>
          {options.map((r: any) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </div>
      {err && <p className="hint">The forecast service is busy. Try again in a bit.</p>}
      {!data && !err && <p className="hint">Loading the snow report…</p>}

      {spots.length > 0 && (
        <div className="panel snownow">
          <h3>Right now</h3>
          <p className="hint" style={{ margin: "0 0 6px" }}>Tap a resort to see its 7-day forecast.</p>
          <div className="tablewrap"><table className="nowt">
            <thead><tr><th>Resort</th><th>Conditions</th><th>On the ground</th><th>Last 3 days</th><th>Next 7 days</th></tr></thead>
            <tbody>{spots.map((sp) => {
              const { past, next } = split(sp), c = conditions(sp.depth, sum(past), sp.temp);
              return (
                <tr key={sp.id} className={open.includes(sp.id) ? "open" : ""}><td><button type="button" className="rowtoggle" aria-expanded={open.includes(sp.id)} onClick={() => toggle(sp.id)}><span aria-hidden="true">{open.includes(sp.id) ? "▾" : "▸"}</span> <b>{sp.id === locked ? "🔒 " : ""}{label(sp.id)}</b></button></td>
                  <td><span className={`cond ${c.tone}`}>{c.label}</span></td>
                  <td className="money">{sp.depth == null ? "–" : `${Math.round(sp.depth * 100)} cm`}</td>
                  <td className="money">{sum(past)} cm</td>
                  <td className="money">{sum(next)} cm</td></tr>
              );
            })}</tbody>
          </table></div>
        </div>
      )}

      <div className="snowgrid">
        {spots.filter((sp) => open.includes(sp.id)).map((sp) => {
          const { past, next } = split(sp);
          const fresh = sum(past), c = conditions(sp.depth, fresh, sp.temp);
          const next3 = sum(next.slice(0, 3)), later = sum(next.slice(3));
          const best = next.reduce((a, x) => (x.snow > (a?.snow || 0) ? x : a), null as Day | null);
          const mx = Math.max(10, ...next.map((x) => x.snow || 0));
          const rainy = next.filter((x) => x.rain >= 2 && x.hi > 1 && (x.freeze ?? 0) > sp.el);
          const mine = added.includes(sp.id);
          return (
            <article className="sr" key={sp.id} data-locked={sp.id === locked || undefined}>
              <header className="sr-h">
                <b>{sp.id === locked ? "🔒 " : ""}{label(sp.id)}</b>
                <span className="row" style={{ gap: 8 }}>
                  {mine && <span className="chip">Added by you</span>}
                  <span className="hint">at {sp.el.toLocaleString("en-US")} m</span>
                  {mine ? <button className="btn ghost small" type="button" onClick={() => { remove(sp.id); setShown(open.filter((x) => x !== sp.id)); }} aria-label={`Take ${label(sp.id)} off the comparison`}>✕ Take off the list</button>
                    : spots[0]?.id !== sp.id && <button className="btn ghost small" type="button" onClick={() => toggle(sp.id)} aria-label={`Close ${label(sp.id)}`}>Close</button>}
                </span>
              </header>
              <div className="now">
                <span className={`cond big ${c.tone}`}>{sky(sp.code)} {c.label}</span>
                <span>{c.text}</span>
              </div>
              <div className="sr-kpi">
                <span><strong>{sp.depth == null ? "–" : Math.round(sp.depth * 100)}<small>{sp.depth == null ? "" : " cm"}</small></strong>on the ground</span>
                <span><strong>{fresh}<small> cm</small></strong>fell, last 3 days</span>
                <span className={next3 >= 20 ? "pow" : ""}><strong>{next3}<small> cm</small></strong>coming, next 3 days</span>
                <span><strong>{later}<small> cm</small></strong>days 4 to 7</span>
              </div>
              {best && best.snow >= 10 && <div className="powder">❄️ Powder day ahead: <b>{wd(best.t)}</b>, {Math.round(best.snow)} cm</div>}
              <h4 className="sub">Next 7 days</h4>
              <div className="days">
                {next.map((x, i) => (
                  <div className={"day" + (i === 0 ? " today" : "")} key={x.t}>
                    <span className="wd">{i === 0 ? "Today" : wd(x.t)}</span>
                    <span className="sky" aria-hidden>{sky(x.code)}</span>
                    <span className="barbox">{x.snow >= 0.5 && <span className="bar" style={{ height: `${Math.round(8 + (92 * x.snow) / mx)}%` }} />}</span>
                    <span className="cm">{x.snow >= 0.5 ? `${Math.round(x.snow)} cm` : "–"}</span>
                    <span className="tt">{Math.round(x.hi)}° <i>{Math.round(x.lo)}°</i></span>
                    {x.wind != null && <span className="wind" title="Max wind">{Math.round(x.wind)} km/h</span>}
                  </div>
                ))}
              </div>
              <p className="hint">Freezing level up to {Math.max(...next.map((x) => x.freeze || 0)).toLocaleString("en-US")} m this week{rainy.length ? `. Rain possible at this height on ${rainy.map((x) => wd(x.t)).join(", ")}.` : "."}</p>
            </article>
          );
        })}
      </div>
      <p className="src">Weather model data from <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>, a third of the way down from the top lift. These are model estimates, not the depths a resort reports, so check its own snow report before you go.</p>
    </section>
  );
}
