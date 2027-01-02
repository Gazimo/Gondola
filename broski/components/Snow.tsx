"use client";
import Icon from "./Icon";
import Select from "./Select";
import { useEffect, useMemo, useState } from "react";
import { byId, groupParams, rankResorts, RESORTS } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { conditions } from "@/lib/snow";
import { SnowSkeleton } from "./Skeleton";

type Day = { t: string; snow: number; hi: number; lo: number; code: number | null; wind: number | null; rain: number; freeze: number | null };
type Spot = { id: string; el: number; depth: number | null; temp: number | null; code?: number | null; today?: string | null; days: Day[] };

// WMO weather codes to a small picture.
const skyName = (c: number | null | undefined) => c == null ? "" : c >= 71 && c <= 86 ? "snow" : c >= 95 ? "storm" : c >= 51 ? "rain" : c >= 45 ? "fog" : c === 3 ? "cloud" : c >= 1 ? "partly" : "sun";
const sky = (c: number | null | undefined) => { const n = skyName(c); return n ? <Icon name={n} size={18} /> : null; };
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
  // Once a resort is locked, Snow is about that resort; others show only if someone adds them to compare.
  const ids = useMemo(() => [...new Set((locked ? [locked, ...added] : [...added, ...ranked]).filter(Boolean) as string[])].slice(0, MAX), [ranked, added, locked]);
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

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <Select className="compact" label="Compare another resort" value="" placeholder={added.length >= MAX_ADDED ? "Remove one to add another" : "Add a resort to compare"} icon="plus" disabled={added.length >= MAX_ADDED} onChange={(v) => add(String(v))} options={options.map((r: any) => ({ value: r.id, label: r.label }))} />
      </div>
      {err && <p className="hint">The forecast service is busy. Try again in a bit.</p>}
      {!data && !err && <SnowSkeleton n={Math.min(3, ids.length || 1)} />}

      {/* One row per resort with its numbers in words; tapping the row opens its 7-day forecast
          right under it, so it is clear what the tap did. */}
      <div className="snowlist">
        {spots.map((sp) => {
          const { past, next } = split(sp);
          const fresh = sum(past), c = conditions(sp.depth, fresh, sp.temp);
          const isOpen = open.includes(sp.id);
          return (
            <div className={`srow${isOpen ? " open" : ""}`} key={sp.id}>
              <button type="button" className="srow-h" aria-expanded={isOpen} aria-controls={`sr-${sp.id}`} onClick={() => toggle(sp.id)}>
                <span className="srow-top">
                  <b>{sp.id === locked ? <><Icon name="lock" size={14} /> </> : ""}{label(sp.id)}</b>
                  <span className={`cond ${c.tone}`}>{sky(sp.code)} {c.label}</span>
                </span>
                <span className="srow-mid">
                  <span className="srow-big"><strong>{sp.depth == null ? "–" : Math.round(sp.depth * 100)}<small> cm</small></strong>snow depth · {sp.el.toLocaleString("en-US")} m</span>
                  <span className="srow-new"><Icon name="snowing" size={14} /><b>{sum(next)} cm</b> new snow in the next 7 days<span className="spark" aria-hidden>{next.slice(0, 7).map((x) => <i key={x.t} style={{ height: `${Math.round(6 + (94 * Math.min(x.snow || 0, 30)) / 30)}%` }} />)}</span></span>
                </span>
                <span className="srow-base">{fresh ? `${fresh} cm in the last 3 days` : "No new snow in the last 3 days"}<span className="srow-chev">{isOpen ? "▴" : "▾"}</span></span>
              </button>
              {isOpen && <Detail sp={sp} locked={locked} mine={added.includes(sp.id)} onRemove={() => { remove(sp.id); setShown(open.filter((x) => x !== sp.id)); }} split={split} wd={wd} />}
            </div>
          );
        })}
      </div>
      <p className="src">Model estimate, not the resort's report · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></p>
    </section>
  );
}

function Detail({ sp, locked, mine, onRemove, split, wd }: { sp: Spot; locked?: string; mine: boolean; onRemove: () => void; split: (s: Spot) => { past: Day[]; next: Day[] }; wd: (t: string) => string }) {
  const { next } = split(sp);
  const mx = Math.max(10, ...next.map((x) => x.snow || 0));
  const rainy = next.filter((x) => x.rain >= 2 && x.hi > 1 && (x.freeze ?? 0) > sp.el);
  return (
    <article className="sr" id={`sr-${sp.id}`} data-locked={sp.id === locked || undefined}>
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
      {rainy.length > 0 && <p className="hint">Rain possible on {rainy.map((x) => wd(x.t)).join(", ")}</p>}
      {mine && <button className="btn ghost small" type="button" onClick={onRemove}>Remove from compare</button>}
    </article>
  );
}
