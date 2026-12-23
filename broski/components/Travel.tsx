"use client";
import { useMemo, useState } from "react";
import { AIRPORTS, haversine, driveHours } from "@/lib/geo.mjs";
import { fareFor, homeAirport, byId, groupParams, pickWeek, rankResorts, weekLabel, eur } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";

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
  const fares = useFares(d.home, week);
  const gateways = useMemo(() => (r ? AIRPORTS.map((a: any) => ({ ...a, hours: driveHours(haversine(r.lat, r.lon, a.lat, a.lon)), fare: fareFor(home, a.code)?.amount || 0, live: fareFor(home, a.code) }))
    .filter((a: any) => a.hours <= 4).sort((a: any, b: any) => a.hours - b.hours).slice(0, 5) : []), [r, home, fares.ver]); // eslint-disable-line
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
              {gateways.map((a: any) => <option key={a.code} value={a.code}>{a.name} ({a.code}) · ~{a.hours} h drive{a.fare ? ` · ${a.live?.live ? "return from" : "fare est."} ${eur(a.fare)}` : ""}</option>)}
            </select></label>
          <label className="fld"><span>Land, first day</span><input className="field" type="time" value={landing} onChange={(e) => setLanding(e.target.value)} /></label>
          <label className="fld"><span>Take off, last day</span><input className="field" type="time" value={takeoff} onChange={(e) => setTakeoff(e.target.value)} /></label>
          <label className="fld"><span>Drive (hours)</span><input className="field" type="number" min={0.25} max={6} step={0.25} value={dh} onChange={(e) => setDrive(+e.target.value)} /></label>
        </div>
        <p className="skidays"><b className="money">{sd.total} ski days</b> <span className="hint">· {sd.full} full days, {sd.first.toFixed(1)} h on the first day, {sd.last.toFixed(1)} h on the last day. Lifts run {hhmm(LIFTS_OPEN)}–{hhmm(LIFTS_CLOSE)}.</span></p>
        <div className="row">
          {store.live && <button className="btn ghost small" type="button" onClick={() => store.updateDetails((x) => ({ ...x, travel: { outLand: landing, backTakeoff: takeoff } }))}>Save these times</button>}
          {gw?.live?.live && gw.live.link && <a className="btn small" href={gw.live.link} target="_blank" rel="noopener noreferrer" onClick={() => track("fare_link_opened", { gw: gw.code })}>See the {eur(gw.fare)} fare</a>}
          {links.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}
        </div>
        {!links.length && <p className="hint">Real fare searches show up here once there&apos;s a week to search for{d.home ? "" : " and a home airport"}. The organizer sets both in Survey → Trip setup.</p>}
        <p className="src">{fares.n ? "Fares marked \"return from\" are the cheapest that travellers found in the last few days for that month (Travelpayouts); the rest, and drive times, are estimates from distance" : "Fares and drive times are estimates from distance"}{homeAirport(home) ? ` from ${homeAirport(home)!.city || home}` : ""}. The search buttons show real prices. An earlier landing often beats a cheaper fare.</p>
      </div>

      <Arrivals store={store} gateways={gateways} />

      <div className="panel">
        <h3>🏠 Lodging</h3>
        <p className="hint">Searches open with your dates and group size. Add what you find in Bookings, with its free-cancellation date in the notes.</p>
        {stays.length ? <div className="row">{stays.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}</div>
          : <p className="hint">Lodging searches show up once there&apos;s a week to search for.</p>}
      </div>
    </section>
  );
}

// Each rider logs their own flight, so the crew can plan the car pickup.
function Arrivals({ store, gateways }: { store: TripStore; gateways: any[] }) {
  const me = store.members.find((m) => m.id === store.meId);
  const f = me?.card.flight || {};
  const [airport, setAirport] = useState(f.airport || gateways[0]?.code || "");
  const [land, setLand] = useState(f.land || "");
  const [takeoff, setTakeoff] = useState(f.takeoff || "");
  const [note, setNote] = useState(f.note || "");
  const [saved, setSaved] = useState("");
  const rows = store.members.map((m) => ({ m, f: m.card.flight || {} }));
  const lands = rows.filter((x) => x.f.land).sort((a, b) => String(a.f.land).localeCompare(String(b.f.land)));
  const last = lands[lands.length - 1];
  const fmt = (v?: string) => (v ? new Date(v).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "not set");
  if (!me) return null;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await store.updateCard(me.id, { ...me.card, flight: { airport, land, takeoff, note: note.slice(0, 60) } });
    setSaved("Saved."); track("flight_saved");
  };
  return (
    <div className="panel">
      <h3>🛬 Crew flights</h3>
      <div className="xlist">
        {rows.map(({ m, f }) => (
          <div className="xrow" key={m.id}><span><b>{m.name}</b>{f.note ? <span className="hint"> · {f.note}</span> : null}</span>
            <span className="hint">{f.airport || "?"} · lands {fmt(f.land)}</span><span className="hint">leaves {fmt(f.takeoff)}</span></div>
        ))}
      </div>
      {last && lands.length > 1 && <p className="hint">Last to land: <b>{last.m.name}</b>, {fmt(last.f.land)} at {last.f.airport}. Plan the car pickup around that.</p>}
      <form className="tgrid" onSubmit={save}>
        <label className="fld wide"><span>Your arrival airport</span>
          <select className="field" value={airport} onChange={(e) => setAirport(e.target.value)}>
            {[...new Set([airport, ...gateways.map((g) => g.code)])].filter(Boolean).map((c) => <option key={c} value={c}>{gateways.find((g) => g.code === c)?.name || c} ({c})</option>)}
          </select></label>
        <label className="fld"><span>You land</span><input className="field" type="datetime-local" value={land} onChange={(e) => setLand(e.target.value)} /></label>
        <label className="fld"><span>You take off home</span><input className="field" type="datetime-local" value={takeoff} onChange={(e) => setTakeoff(e.target.value)} /></label>
        <label className="fld"><span>Flight no. or note</span><input className="field" maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. LY 345" /></label>
      </form>
      <div className="row"><button className="btn small" type="button" onClick={save as any}>Save my flight</button><span className="hint">{saved}</span></div>
    </div>
  );
}
