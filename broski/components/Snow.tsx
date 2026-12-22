"use client";
import { useEffect, useMemo, useState } from "react";
import { byId, groupParams, rankResorts } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

type Day = { t: string; snow: number; hi: number; lo: number; code: number | null; wind: number | null; rain: number; freeze: number | null };
type Spot = { id: string; el: number; depth: number | null; temp: number | null; days: Day[] };

// WMO weather codes to a small picture.
const sky = (c: number | null) => c == null ? "" : c >= 71 && c <= 86 ? "❄️" : c >= 95 ? "⛈️" : c >= 51 ? "🌧️" : c >= 45 ? "🌫️" : c === 3 ? "☁️" : c >= 1 ? "⛅" : "☀️";
const sum = (ds: Day[]) => Math.round(ds.reduce((a, d) => a + (d.snow || 0), 0));

export default function Snow({ store }: { store: TripStore }) {
  const locked = store.trip.details.locked;
  const ranked = useMemo(() => {
    const d = store.trip.details;
    const top = d.shortlist?.length ? d.shortlist : rankResorts(groupParams(store.responses, d), d).map((x: any) => x.r.id);
    return [...new Set([locked, ...top].filter(Boolean))] as string[];
  }, [store.responses, locked, store.trip.details]);
  const [extra, setExtra] = useState("");
  const ids = useMemo(() => [...new Set([...ranked.slice(0, 4), extra].filter(Boolean))].slice(0, 5), [ranked, extra]);
  const [data, setData] = useState<{ at: string; spots: Spot[] } | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setErr(false);
    fetch(`/api/snow?ids=${ids.join(",")}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ids.join(",")]); // eslint-disable-line

  const label = (id: string) => byId(id)?.label || id;
  const wd = (t: string) => new Date(t + "T12:00").toLocaleDateString("en-GB", { weekday: "short" });
  const spots = (data?.spots || []).slice().sort((a, b) => Number(b.id === locked) - Number(a.id === locked) || sum(b.days) - sum(a.days));
  const most = spots[0];

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <p className="lede" style={{ margin: 0 }}>7-day forecast on the mountain{most && sum(most.days) >= 10 ? <>. Most snow: <b>{label(most.id)}</b>, {sum(most.days)} cm.</> : "."}</p>
        <select className="field compact" value={extra} onChange={(e) => setExtra(e.target.value)} aria-label="Compare another resort">
          <option value="">Compare another resort…</option>
          {ranked.slice(4, 30).map((id) => <option key={id} value={id}>{label(id)}</option>)}
        </select>
      </div>
      {err && <p className="hint">The forecast service is busy. Try again in a bit.</p>}
      {!data && !err && <p className="hint">Loading the forecast…</p>}
      <div className="snowgrid">
        {spots.map((sp) => {
          const next3 = sum(sp.days.slice(0, 3)), later = sum(sp.days.slice(3));
          const best = sp.days.reduce((a, d) => (d.snow > (a?.snow || 0) ? d : a), null as Day | null);
          const mx = Math.max(10, ...sp.days.map((d) => d.snow || 0));
          const rainy = sp.days.filter((d) => d.rain >= 2 && d.hi > 1 && (d.freeze ?? 0) > sp.el);
          return (
            <article className="sr" key={sp.id} data-locked={sp.id === locked || undefined}>
              <header className="sr-h"><b>{sp.id === locked ? "🔒 " : ""}{label(sp.id)}</b><span className="hint">forecast at {sp.el.toLocaleString("en-US")} m</span></header>
              <div className="sr-kpi">
                <span className={next3 >= 20 ? "pow" : ""}><strong>{next3}<small> cm</small></strong>next 3 days</span>
                <span><strong>{later}<small> cm</small></strong>days 4 to 7</span>
                <span><strong>{sp.depth == null ? "–" : Math.round(sp.depth * 100)}<small>{sp.depth == null ? "" : " cm"}</small></strong>on the ground</span>
                <span><strong>{sp.temp == null ? "–" : Math.round(sp.temp)}<small>°C</small></strong>now</span>
              </div>
              {best && best.snow >= 10 && <div className="powder">❄️ Powder day: <b>{wd(best.t)}</b>, {Math.round(best.snow)} cm</div>}
              <div className="days">
                {sp.days.map((d, i) => (
                  <div className={"day" + (i === 0 ? " today" : "")} key={d.t}>
                    <span className="wd">{i === 0 ? "Today" : wd(d.t)}</span>
                    <span className="sky" aria-hidden>{sky(d.code)}</span>
                    <span className="barbox">{d.snow >= 0.5 && <span className="bar" style={{ height: `${Math.round(8 + (92 * d.snow) / mx)}%` }} />}</span>
                    <span className="cm">{d.snow >= 0.5 ? `${Math.round(d.snow)} cm` : "–"}</span>
                    <span className="tt">{Math.round(d.hi)}° <i>{Math.round(d.lo)}°</i></span>
                    {d.wind != null && <span className="wind" title="Max wind">{Math.round(d.wind)} km/h</span>}
                  </div>
                ))}
              </div>
              <p className="hint">Freezing level up to {Math.max(...sp.days.map((d) => d.freeze || 0)).toLocaleString("en-US")} m this week{rainy.length ? `. Rain possible at this height on ${rainy.map((d) => wd(d.t)).join(", ")}.` : "."}</p>
            </article>
          );
        })}
      </div>
      <p className="src">Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>, a third of the way down from the top lift. Model estimates, not resort-reported depths.</p>
    </section>
  );
}
