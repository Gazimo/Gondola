"use client";
import { useMemo, useState } from "react";
import { RESORTS, RESORT_DATA } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

const COLS = [
  ["name", "Resort"], ["km", "Total km"], ["br", "Blue + red"], ["adv", "Black + freeride"], ["top", "Top"], ["snow", "Snowfall (poor season)"], ["bars", "Bars"],
] as const;

export default function Resorts({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const history = d.history || {};
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<string>("km");
  const [beenOnly, setBeenOnly] = useState(false);
  const val = (r: any, k: string) => ({ name: r.label, km: r.km.total, br: r.km.easy + r.km.inter, adv: r.km.adv + r.km.free, top: r.maxEl || 0, snow: r.snowHist?.poor ?? -1, bars: r.bars ?? -1 } as any)[k];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return RESORTS.filter((r: any) => (!s || `${r.name} ${r.countryName} ${r.region || ""} ${r.locality || ""}`.toLowerCase().includes(s)) && (!beenOnly || (history[r.id] || []).length))
      .sort((a: any, b: any) => (sort === "name" ? val(a, sort).localeCompare(val(b, sort)) : val(b, sort) - val(a, sort)))
      .sort((a: any, b: any) => Number(b.id === d.locked) - Number(a.id === d.locked));
  }, [q, sort, beenOnly, history, d.locked]); // eslint-disable-line

  const toggleBeen = (id: string) => store.updateDetails((x) => {
    const h = { ...(x.history || {}) };
    if ((h[id] || []).length) delete h[id]; else h[id] = ["been"];
    return { ...x, history: h };
  });

  return (
    <section className="sec">
      <p className="lede">Every Alpine ski area with 30 km of runs or more ({RESORTS.length}). Tick where the crew has been: it only affects &quot;new place or old favourite&quot;.</p>
      <div className="row">
        <input className="field" placeholder="Search resort, country, region" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="hint"><input type="checkbox" checked={beenOnly} onChange={(e) => setBeenOnly(e.target.checked)} /> Only where we&apos;ve been</label>
      </div>
      <div className="tbl"><table>
        <thead><tr>{COLS.map(([k, l]) => <th key={k}><button type="button" className="thbtn" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}{sort === k ? " ▾" : ""}</button></th>)}<th>Been</th></tr></thead>
        <tbody>
          {list.slice(0, 120).map((r: any) => (
            <tr key={r.id} style={r.id === d.locked ? { background: "color-mix(in srgb,var(--accent) 8%,transparent)" } : undefined}>
              <td><b>{r.id === d.locked ? "🔒 " : ""}{r.website ? <a href={r.website} target="_blank" rel="noopener noreferrer">{r.label}</a> : r.label}</b>
                <div className="src">{r.countryName}{r.region ? ` · ${r.region}` : ""}</div></td>
              <td className="n">{Math.round(r.km.total)}</td>
              <td className="n">{Math.round(r.km.easy + r.km.inter)}</td>
              <td className="n">{Math.round(r.km.adv + r.km.free)}</td>
              <td className="n">{r.maxEl ? `${r.maxEl.toLocaleString("en-US")} m` : "–"}</td>
              <td className="n">{r.snowHist ? `${r.snowHist.poor} cm` : "–"}</td>
              <td className="n">{r.bars ?? "–"}</td>
              <td><input type="checkbox" aria-label={`Been to ${r.label}`} checked={(history[r.id] || []).length > 0} onChange={() => toggleBeen(r.id)} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {list.length > 120 && <p className="hint">Showing 120 of {list.length}. Search to narrow it down.</p>}
      <p className="src">Runs, lifts and elevation from <a href="https://openskidata.org" target="_blank" rel="noopener noreferrer">OpenSkiData</a> (© OpenStreetMap contributors, OpenSkiMap.org, Skimap.org, ODbL), updated {new Date(RESORT_DATA.builtAt).toLocaleDateString("en-GB")}. Snowfall: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> historical weather (ERA5), last 10 winters. Bars: OpenStreetMap. Not every resort has snow and bar data yet; it fills in daily.</p>
    </section>
  );
}
