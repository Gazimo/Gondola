"use client";
import Link from "next/link";
import { useState } from "react";
import { byId, weekLabel } from "@/lib/engine";

export type TripRow = { id: string; name: string; created_at?: string; details?: any; trip_members?: { display_name: string }[] };

// Your trips, the way travel apps show them: the next trip as a big card, the rest as compact rows.
const today = () => new Date().toISOString().slice(0, 10);
const hue = (id: string) => [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
function Thumb({ id }: { id: string }) {
  const h = hue(id);
  return (
    <svg className="tthumb" viewBox="0 0 100 100" aria-hidden preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="100" fill={`hsl(${h} 55% 86%)`} />
      <path d="M0 78 L28 40 L44 58 L64 26 L100 72 L100 100 L0 100Z" fill={`hsl(${h} 35% 58%)`} />
      <path d="M64 26 L55 40 L60 39 L64 44 L69 38 L73 40Z M28 40 L22 48 L27 47 L31 51 L34 48Z" fill="#fff" />
      <path d="M0 88 C30 80 60 94 100 84 L100 100 L0 100Z" fill="#fff" />
    </svg>
  );
}
function when(d: any) {
  const r: any = d?.locked ? byId(d.locked) : null;
  if (r && d.week) return { where: r.label, sub: weekLabel(d.week, 4), soon: d.week >= today() };
  if (r) return { where: r.label, sub: "Dates to pick", soon: true };
  return { where: "", sub: "Planning", soon: true };
}
function Crew({ t }: { t: TripRow }) {
  const ms = t.trip_members || [];
  return <span className="tavs">{ms.slice(0, 3).map((m, i) => <i key={i}>{(m.display_name || "?")[0]}</i>)}{ms.length > 3 && <i className="plus">+{ms.length - 3}</i>}</span>;
}

// The one upcoming trip, as a slim "View trip details" banner on the home page. The full list lives under Trips.
export function NextTrip({ trips }: { trips: TripRow[] }) {
  if (!trips.length) return null;
  const rows = trips.map((t) => ({ t, w: when(t.details) }));
  const next = rows.filter((x) => x.w.soon && x.t.details?.week).sort((a, b) => a.t.details.week.localeCompare(b.t.details.week))[0] || rows[0];
  const days = next.t.details?.week ? Math.ceil((Date.parse(next.t.details.week + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5) : null;
  return (
    <Link className="nextbar" href={`/trip/${next.t.id}`}>
      <span className="nb-b"><b>View trip details</b><span className="ts">{[next.t.name, next.w.where, next.w.sub].filter(Boolean).join(" · ")} ›</span></span>
      {days != null && days > 0 ? <span className="nb-d"><small>Starts in</small><b>{days}</b><small>{days === 1 ? "day" : "days"}</small></span> : <Thumb id={next.t.id} />}
    </Link>
  );
}

export default function TripsList({ trips }: { trips: TripRow[] }) {
  const [all, setAll] = useState(false);
  if (!trips.length) return null;
  const rows = trips.map((t) => ({ t, w: when(t.details) }));
  const upcoming = rows.filter((x) => x.w.soon && x.t.details?.week).sort((a, b) => a.t.details.week.localeCompare(b.t.details.week));
  const next = upcoming[0] || rows[0];
  const rest = rows.filter((x) => x !== next);
  const shown = all ? rest : rest.slice(0, 4);
  return (
    <section className="trips">
      <Link className="tnext" href={`/trip/${next.t.id}`}>
        <Thumb id={next.t.id} />
        <span className="tnext-b">
          <span className="tk">{next.t.details?.week && next.w.soon ? "Next trip" : "Latest trip"}</span>
          <b>{next.t.name}</b>
          <span className="ts">{[next.w.where, next.w.sub].filter(Boolean).join(" · ")}</span>
          <Crew t={next.t} />
        </span>
      </Link>
      {rest.length > 0 && <>
        <div className="tdiv"><span>Other trips</span></div>
        <div className="tgrid2">
          {shown.map(({ t, w }) => (
            <Link className="trow" key={t.id} href={`/trip/${t.id}`}>
              <Thumb id={t.id} />
              <span className="trow-b"><b>{t.name}</b><span className="ts">{[w.where, w.sub].filter(Boolean).join(" · ")}</span></span>
              <Crew t={t} />
            </Link>
          ))}
        </div>
        {rest.length > 4 && <button type="button" className="tmore" onClick={() => setAll(!all)}>{all ? "Show less" : `View all ${rest.length}`}</button>}
      </>}
    </section>
  );
}
