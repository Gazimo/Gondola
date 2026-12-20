"use client";
import { useMemo, useState } from "react";
import { AIRPORTS, haversine, driveHours } from "@/lib/geo.mjs";
import { FLIGHTS, byId, groupParams, pickWeek, rankResorts, weekLabel, eur } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

const LIFTS_OPEN = 8.5, LIFTS_CLOSE = 16.5;
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const toH = (t: string) => { const [h, m] = (t || "0:0").split(":").map(Number); return h + (m || 0) / 60; };
const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);

// Ski days from flight times: an hour to get the car, the drive, half an hour to gear up;
// on the way home, off the slope with the drive, the car and 2.5 h at the airport to spare.
export function skiDays(nights: number, landing: string, takeoff: string, drive: number) {
  const first = Math.max(0, Math.min(LIFTS_CLOSE, LIFTS_CLOSE) - (toH(landing) + 1 + drive + 0.5));
  const last = Math.max(0, Math.min(LIFTS_CLOSE, toH(takeoff) - 2.5 - drive - 1) - LIFTS_OPEN);
  const full = Math.max(0, nights - 1);
  const day = LIFTS_CLOSE - LIFTS_OPEN;
  return { first, last, full, total: Math.round((full + Math.min(1, first / day) + Math.min(1, last / day)) * 4) / 4 };
}

export default function Travel({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const g = useMemo(() => groupParams(store.responses, d), [store.responses, d]);
  const resortId = d.locked || d.shortlist?.[0] || rankResorts(g, d)[0]?.r.id;
  const r: any = byId(resortId);
  const week = d.week || pickWeek(g) || g.weeks[0];
  const nights = g.nights;
  const out = week, back = week ? addDays(week, nights) : "";
  const people = Math.max(1, store.members.length);
  const home = d.home || "TLV";
  const fares = (FLIGHTS as any)[home] || {};
  const gateways = useMemo(() => (r ? AIRPORTS.map((a: any) => ({ ...a, hours: driveHours(haversine(r.lat, r.lon, a.lat, a.lon)), fare: fares[a.code] }))
    .filter((a: any) => a.hours <= 4).sort((a: any, b: any) => a.hours - b.hours).slice(0, 5) : []), [r, fares]);
  const [ap, setAp] = useState<string>(gateways[0]?.code || "");
  const [landing, setLanding] = useState(d.travel?.outLand || "08:40");
  const [takeoff, setTakeoff] = useState(d.travel?.backTakeoff || "21:00");
  const gw = gateways.find((a: any) => a.code === ap) || gateways[0];
  const [drive, setDrive] = useState<number | null>(null);
  const dh = drive ?? gw?.hours ?? 2;
  const sd = skiDays(nights, landing, takeoff, dh);

  if (!r) return <section className="sec"><p className="lede">Answer the survey first; travel planning starts from the top resort.</p></section>;
  const place = encodeURIComponent(r.locality || r.label);
  const links = gw && out ? [
    ["Google Flights", `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${home} to ${gw.code} on ${out} through ${back}`)}`],
    ["Skyscanner", `https://www.skyscanner.net/transport/flights/${home.toLowerCase()}/${gw.code.toLowerCase()}/${out.slice(2).replace(/-/g, "")}/${back.slice(2).replace(/-/g, "")}/?adultsv2=${people}`],
  ] : [];
  const stays = out ? [
    ["Booking.com", `https://www.booking.com/searchresults.html?ss=${place}&checkin=${out}&checkout=${back}&group_adults=${people}&no_rooms=1`],
    ["Airbnb", `https://www.airbnb.com/s/${place}/homes?checkin=${out}&checkout=${back}&adults=${people}`],
  ] : [];

  return (
    <section className="sec">
      <p className="lede">{d.locked ? "Locked" : "Top pick so far"}: <b>{r.label}</b>{week ? ` · ${weekLabel(week, nights)}` : ""} · {people} people.</p>

      <div className="panel">
        <h3>✈️ Which airport gives the most ski days?</h3>
        <div className="tgrid">
          <label className="fld wide"><span>Fly into</span>
            <select className="field" value={gw?.code} onChange={(e) => { setAp(e.target.value); setDrive(null); }}>
              {gateways.map((a: any) => <option key={a.code} value={a.code}>{a.name} ({a.code}) · ~{a.hours} h drive{a.fare ? ` · ~${eur(a.fare)}` : ""}</option>)}
            </select></label>
          <label className="fld"><span>Land, first day</span><input className="field" type="time" value={landing} onChange={(e) => setLanding(e.target.value)} /></label>
          <label className="fld"><span>Take off, last day</span><input className="field" type="time" value={takeoff} onChange={(e) => setTakeoff(e.target.value)} /></label>
          <label className="fld"><span>Drive (hours)</span><input className="field" type="number" min={0.25} max={6} step={0.25} value={dh} onChange={(e) => setDrive(+e.target.value)} /></label>
        </div>
        <p className="skidays"><b className="money">{sd.total} ski days</b> <span className="hint">· {sd.full} full days, {sd.first.toFixed(1)} h on the first day, {sd.last.toFixed(1)} h on the last day. Lifts run {hhmm(LIFTS_OPEN)}–{hhmm(LIFTS_CLOSE)}.</span></p>
        <div className="row">
          {store.live && <button className="btn ghost small" type="button" onClick={() => store.updateDetails((x) => ({ ...x, travel: { outLand: landing, backTakeoff: takeoff } }))}>Save these times</button>}
          {links.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}
        </div>
        <p className="src">Drive times are estimates from distance. Compare a couple of airports: an earlier landing often beats a cheaper fare.</p>
      </div>

      <div className="panel">
        <h3>🏠 Lodging</h3>
        <p className="hint">Searches open with your dates and group size. Add what you find in Bookings, with its free-cancellation date in the notes.</p>
        <div className="row">{stays.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}</div>
      </div>
    </section>
  );
}
