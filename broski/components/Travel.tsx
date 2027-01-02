"use client";
import { DEFAULT_HOME } from "@/lib/home";
import { useMemo, useState } from "react";
import { AIRPORTS, haversine, driveHours } from "@/lib/geo.mjs";
import { fareFor, homeAirport, byId, groupParams, pickWeek, rankResorts, weekLabel, eur } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";
import { AirportPicker } from "./AirportPicker";
import { aviasalesLink } from "@/lib/affiliate";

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
  const home = d.home || DEFAULT_HOME;
  const fares = useFares(d.home || DEFAULT_HOME, week);
  const gateways = useMemo(() => (r ? AIRPORTS.map((a: any) => ({ ...a, hours: driveHours(haversine(r.lat, r.lon, a.lat, a.lon)), fare: fareFor(home, a.code)?.amount || 0, live: fareFor(home, a.code) }))
    .filter((a: any) => a.hours <= 4).sort((a: any, b: any) => a.hours - b.hours).slice(0, 5) : []), [r, home, fares.ver]); // eslint-disable-line
  const [ap, setAp] = useState<string>("");
  const [landing, setLanding] = useState(d.travel?.outLand || "08:40");
  const [takeoff, setTakeoff] = useState(d.travel?.backTakeoff || "21:00");
  const opts = gateways.map((a: any) => ({ ...a, sd: skiDays(nights, landing, takeoff, a.hours).total }));
  const most = opts.reduce((b: any, a: any) => (!b || a.sd > b.sd || (a.sd === b.sd && (a.fare || 9e9) < (b.fare || 9e9)) ? a : b), null);
  const cheap = opts.filter((a: any) => a.fare).reduce((b: any, a: any) => (!b || a.fare < b.fare ? a : b), null);
  const gw = gateways.find((a: any) => a.code === ap) || most || gateways[0];
  const [drive, setDrive] = useState<number | null>(null);
  const dh = drive ?? gw?.hours ?? 2;
  const sd = skiDays(nights, landing, takeoff, dh);

  if (!r) return <section className="sec"><p className="lede">Answer the survey first; travel planning starts from the top resort.</p></section>;
  const place = encodeURIComponent(r.locality || r.label);
  const avia = gw && out ? aviasalesLink(home, gw.code, out, back, people) : "";
  const links = gw && out ? [
    ...(avia ? [["Aviasales", avia]] : []),
    ["Google Flights", `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${home} to ${gw.code} on ${out} through ${back}`)}`],
    ["Skyscanner", `https://www.skyscanner.net/transport/flights/${home.toLowerCase()}/${gw.code.toLowerCase()}/${out.slice(2).replace(/-/g, "")}/${back.slice(2).replace(/-/g, "")}/?adultsv2=${people}`],
  ] : [];

  const myFlight = !!store.members.find((m) => m.id === store.meId)?.card.flight?.land;
  // One flow: see who flies when, pick the airport that gives the most ski days, search it, then log what you booked.
  return (
    <section className="sec flights">
      <p className="lede">{d.locked ? "Locked" : "Top pick so far"}: <b>{r.label}</b>{week ? ` · ${weekLabel(week, nights)}` : ""} · {people} {people === 1 ? "person" : "people"}.</p>

      {myFlight && <Arrivals store={store} gateways={gateways} pick={gw?.code || ""} />}

      <div className="panel">
        <h3>Find your flight</h3>
        <details className="homeline">
          <summary>Flying from <b>{homeAirport(home)?.city || home} ({home})</b> · Change</summary>
          <AirportPicker id="f-home" value={d.home || ""} onChange={(c) => c && store.updateDetails((x) => ({ ...x, home: c }))} />
        </details>
        <div className="apts" role="radiogroup" aria-label="Airport to fly into">
          {opts.map((a: any) => (
            <button key={a.code} type="button" role="radio" aria-checked={gw?.code === a.code} className={`apt${gw?.code === a.code ? " on" : ""}`} onClick={() => { setAp(a.code); setDrive(null); }}>
              <span className="apt-c">{a.code}</span>
              <span className="grow"><b>{a.name}</b><span className="hint">{a.hours} h drive{a.fare ? ` · ${a.live?.live ? "from " : "~"}${eur(a.fare)}` : ""}</span></span>
              <span className="apt-d"><b>{a.sd}</b><span className="hint">ski days</span></span>
              {(a.code === most?.code || a.code === cheap?.code) && <span className="apt-t">{a.code === most?.code ? "Most skiing" : "Cheapest"}</span>}
            </button>
          ))}
        </div>
        {gw && links.length > 0 && <p className="hint srch">Search flights to {gw.name} ({gw.code}), {weekLabel(week, nights)}:</p>}
        <div className="btnrow">
          {gw?.live?.live && gw.live.link && <a className="btn small" href={gw.live.link} target="_blank" rel="noopener noreferrer" onClick={() => track("fare_link_opened", { gw: gw.code })}>See the {eur(gw.fare)} fare</a>}
          {links.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer" aria-label={`Search ${l} for flights to ${gw?.name}`}>{l}</a>)}
        </div>
        {!links.length && <p className="hint">Flight searches show up here once the week is set.</p>}
        <details className="times">
          <summary>Ski days assume you land at {landing} and fly home at {takeoff}. Change</summary>
          <div className="tgrid">
            <label className="fld"><span>Land, first day</span><input className="field" type="time" value={landing} onChange={(e) => setLanding(e.target.value)} /></label>
            <label className="fld"><span>Take off, last day</span><input className="field" type="time" value={takeoff} onChange={(e) => setTakeoff(e.target.value)} /></label>
            <label className="fld"><span>Drive to {gw?.code} (hours)</span><input className="field" type="number" min={0.25} max={6} step={0.25} value={dh} onChange={(e) => setDrive(+e.target.value)} /></label>
          </div>
          <p className="hint">{sd.full} full days, {sd.first.toFixed(1)} h on the first day, {sd.last.toFixed(1)} h on the last. Lifts run {hhmm(LIFTS_OPEN)}–{hhmm(LIFTS_CLOSE)}.</p>
        </details>
        <p className="src">{fares.n ? "\"From\" fares are the cheapest seen in the last few days (Travelpayouts); the rest, and drive times, are estimates" : "Fares and drive times are estimates"}{homeAirport(home) ? ` from ${homeAirport(home)!.city || home}` : ""}. The searches show real prices.</p>
      </div>
      {!myFlight && <Arrivals store={store} gateways={gateways} pick={gw?.code || ""} />}
    </section>
  );
}

// Each rider logs their own flight, so the crew can plan the car pickup.
function Arrivals({ store, gateways, pick }: { store: TripStore; gateways: any[]; pick: string }) {
  const me = store.members.find((m) => m.id === store.meId);
  const f = me?.card.flight || {};
  const [airport, setAirport] = useState(f.airport || "");
  const [edit, setEdit] = useState(false);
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
    await store.updateCard(me.id, { ...me.card, flight: { airport: airport || pick, land, takeoff, note: note.slice(0, 60) } });
    setSaved("Saved."); setEdit(false); track("flight_saved");
  };
  const mineSet = !!f.land;
  return (
    <div className="panel">
      <h3>Who flies when</h3>
      <div className="xlist">
        {rows.map(({ m, f }) => (
          <div className="xrow" key={m.id}><span><b>{m.name}{m.id === store.meId ? " (you)" : ""}</b>{f.note ? <span className="hint"> · {f.note}</span> : null}</span>
            {f.land ? <><span className="hint">{f.airport || "?"} · lands {fmt(f.land)}</span><span className="hint">leaves {fmt(f.takeoff)}</span></> : <span className="hint">Not booked yet</span>}</div>
        ))}
      </div>
      {last && lands.length > 1 && <p className="hint">Last to land: <b>{last.m.name}</b>, {fmt(last.f.land)} at {last.f.airport}.</p>}
      {mineSet && !edit ? <div className="row"><button className="btn ghost small" type="button" onClick={() => setEdit(true)}>Change my flight</button><span className="hint">{saved}</span></div> : <>
        <p className="hint">{mineSet ? "Change your flight:" : "Booked your flight? Add it so the crew can plan the pickup."}</p>
        <form className="tgrid" onSubmit={save}>
          <label className="fld wide"><span>Your arrival airport</span>
            <select className="field" value={airport || pick} onChange={(e) => setAirport(e.target.value)}>
              {[...new Set([airport || pick, ...gateways.map((g) => g.code)])].filter(Boolean).map((c) => <option key={c} value={c}>{gateways.find((g) => g.code === c)?.name || c} ({c})</option>)}
            </select></label>
          <label className="fld"><span>You land</span><input className="field" type="datetime-local" value={land} onChange={(e) => setLand(e.target.value)} /></label>
          <label className="fld"><span>You take off home</span><input className="field" type="datetime-local" value={takeoff} onChange={(e) => setTakeoff(e.target.value)} /></label>
          <label className="fld"><span>Flight no. or note</span><input className="field" maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. LY 345" /></label>
        </form>
        <div className="row"><button className="btn small" type="button" onClick={save as any}>Save my flight</button><span className="hint">{saved}</span></div>
      </>}
    </div>
  );
}
