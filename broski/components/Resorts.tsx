"use client";
import Icon from "./Icon";
import { useMemo, useState } from "react";
import { RESORTS, RESORT_DATA } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

const COLS = [
  ["name", "Resort", ""], ["km", "Runs", "km"], ["br", "Blue + red", "km"], ["adv", "Black + off-piste", "km"], ["top", "Top lift", "m"], ["snow", "Snow, poor year", "cm"], ["bars", "Bars", "nearby"],
] as const;
const COUNTRIES = [...new Set(RESORTS.map((r: any) => r.countryName))].sort() as string[];

export default function Resorts({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const history = d.history || {};
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<string>("km");
  const [beenOnly, setBeenOnly] = useState(false);
  const [country, setCountry] = useState("");
  const [minKm, setMinKm] = useState(0);
  const val = (r: any, k: string) => ({ name: r.label, km: r.km.total, br: r.km.easy + r.km.inter, adv: r.km.adv + r.km.free, top: r.maxEl || 0, snow: r.snowHist?.poor ?? -1, bars: r.bars ?? -1 } as any)[k];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return RESORTS.filter((r: any) => (!s || `${r.name} ${r.countryName} ${r.region || ""} ${r.locality || ""}`.toLowerCase().includes(s)) && (!beenOnly || (history[r.id] || []).length) && (!country || r.countryName === country) && r.km.total >= minKm)
      .sort((a: any, b: any) => (sort === "name" ? val(a, sort).localeCompare(val(b, sort)) : val(b, sort) - val(a, sort)))
      .sort((a: any, b: any) => Number(b.id === d.locked) - Number(a.id === d.locked));
  }, [q, sort, beenOnly, history, d.locked, country, minKm]); // eslint-disable-line

  const toggleBeen = (id: string) => store.updateDetails((x) => {
    const h = { ...(x.history || {}) };
    if ((h[id] || []).length) delete h[id]; else h[id] = ["been"];
    return { ...x, history: h };
  });

  return (
    <section className="sec">
      <p className="lede">Every Alpine ski area with 30 km of runs or more ({RESORTS.length}). Filter, sort by any column, and tick where the crew has been.</p>
      <div className="filters">
        <input className="field" placeholder="Search a resort or region" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search resorts" />
        <select className="field" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
          <option value="">All countries</option>{COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="field" value={minKm} onChange={(e) => setMinKm(+e.target.value)} aria-label="Size">
          <option value={0}>Any size</option><option value={100}>100 km of runs or more</option><option value={200}>200 km or more</option><option value={400}>400 km or more</option>
        </select>
        <label className="check"><input type="checkbox" checked={beenOnly} onChange={(e) => setBeenOnly(e.target.checked)} /> Where the crew has been</label>
        <span className="hint">{list.length} resorts</span>
      </div>
      <div className="tbl"><table>
        <thead><tr>{COLS.map(([k, l, u]) => <th key={k} className={k === "name" ? "" : "n"}><button type="button" className="thbtn" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}{sort === k ? " ↓" : ""}{u && <small>{u}</small>}</button></th>)}<th className="n">Been</th></tr></thead>
        <tbody>
          {list.slice(0, 120).map((r: any) => (
            <tr key={r.id} style={r.id === d.locked ? { background: "color-mix(in srgb,var(--accent) 8%,transparent)" } : undefined}>
              <td><b>{r.id === d.locked ? <><Icon name="lock" size={14} /> </> : ""}{r.website ? <a href={r.website} target="_blank" rel="noopener noreferrer">{r.label}</a> : r.label}</b>
                <div className="src">{r.countryName}{r.region ? ` · ${r.region}` : ""}</div></td>
              <td className="n">{Math.round(r.km.total)}</td>
              <td className="n">{Math.round(r.km.easy + r.km.inter)}</td>
              <td className="n">{Math.round(r.km.adv + r.km.free)}</td>
              <td className="n">{r.maxEl ? r.maxEl.toLocaleString("en-US") : "–"}</td>
              <td className="n">{r.snowHist ? r.snowHist.poor : "–"}</td>
              <td className="n">{r.bars ?? "–"}</td>
              <td className="n"><input type="checkbox" aria-label={`Been to ${r.label}`} checked={(history[r.id] || []).length > 0} onChange={() => toggleBeen(r.id)} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {list.length > 120 && <p className="hint">Showing 120 of {list.length}. Search to narrow it down.</p>}
      <p className="src">Runs, lifts and elevation from <a href="https://openskidata.org" target="_blank" rel="noopener noreferrer">OpenSkiData</a> (© OpenStreetMap contributors, OpenSkiMap.org, Skimap.org, ODbL), updated {new Date(RESORT_DATA.builtAt).toLocaleDateString("en-GB")}. Snowfall: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> historical weather (ERA5), last 10 winters. Bars: OpenStreetMap. Not every resort has snow and bar data yet; it fills in daily.</p>
    </section>
  );
}
