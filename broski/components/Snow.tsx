"use client";
import { useEffect, useMemo, useState } from "react";
import { RESORTS, groupParams, rankResorts } from "@/lib/engine";
import { COORDS } from "@/lib/coords";
import type { TripStore } from "@/lib/useTrip";

type Spot = { id: string; depth: number | null; temp: number | null; days: { t: string; snow: number; hi: number; lo: number }[] };

export default function Snow({ store }: { store: TripStore }) {
  const locked = store.trip.details.locked;
  const ids = useMemo(() => {
    const top = rankResorts(groupParams(store.responses), store.trip.details.history || {}).map((x: any) => x.r.id);
    return [...new Set([locked, ...top].filter(Boolean))].slice(0, 4) as string[];
  }, [store.responses, locked, store.trip.details.history]);
  const [data, setData] = useState<{ at: string; spots: Spot[] } | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setErr(false);
    fetch(`/api/snow?ids=${ids.join(",")}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ids.join(",")]); // eslint-disable-line

  const label = (id: string) => RESORTS.find((r: any) => r.id === id)?.name || id;
  const day = (t: string) => new Date(t + "T12:00").toLocaleDateString("en-GB", { weekday: "short" });

  return (
    <section className="sec">
      <p className="lede">7-day forecast at riding altitude for the locked resort and the current top picks.</p>
      {err && <p className="hint">The forecast service is busy. Try again in a bit.</p>}
      {!data && !err && <p className="hint">Loading the forecast…</p>}
      {data && (
        <div className="snowgrid">
          {data.spots.map((sp) => {
            const wk = sp.days.reduce((a, d) => a + (d.snow || 0), 0), mx = Math.max(5, ...sp.days.map((d) => d.snow || 0));
            return (
              <div className="sr" key={sp.id} style={sp.id === locked ? { borderColor: "var(--accent)" } : undefined}>
                <div className="sr-h"><b>{sp.id === locked ? "🔒 " : ""}{label(sp.id)}</b><span className="hint">{COORDS[sp.id]?.spot}, {COORDS[sp.id]?.el.toLocaleString("en-US")} m</span></div>
                <div className="sr-kpi">
                  <span><strong>{sp.depth == null ? "–" : Math.round(sp.depth * 100) + " cm"}</strong>snow depth (model)</span>
                  <span><strong>{Math.round(wk)} cm</strong>new snow, 7 days</span>
                  <span><strong>{sp.temp == null ? "–" : Math.round(sp.temp) + "°"}</strong>now</span>
                </div>
                <div className="days">
                  {sp.days.map((d) => (
                    <div className="day" key={d.t}><span className="cm">{d.snow >= 0.5 ? Math.round(d.snow) : ""}</span>
                      <span className="bar" style={{ height: Math.round(4 + (56 * (d.snow || 0)) / mx) }} /><span>{day(d.t)}</span><span>{Math.round(d.lo)}°/{Math.round(d.hi)}°</span></div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="src">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (model estimates, not resort-reported depths).</p>
    </section>
  );
}
