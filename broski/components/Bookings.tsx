"use client";
import Icon from "./Icon";
import { DEFAULT_HOME } from "@/lib/home";
import { useEffect, useMemo, useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import type { Booking } from "@/lib/types";
import { byId, eur, weekLabel, groupParams, rankResorts, homeAirport, displayCurrency, clean } from "@/lib/engine";
import { ICON, LABEL, coverage, staySearches, stillOpen, type Kind } from "@/lib/booked";
import { stay22Map, aviasalesLink } from "@/lib/affiliate";
import { AIRPORTS, haversine, driveHours } from "@/lib/geo.mjs";
import { useFlights, addDays, type Flight } from "@/lib/useFlights";
import { tripNights } from "@/lib/stage";
import { perPerson } from "@/lib/summary";
import { logEvent } from "@/lib/events";
import { useConfirm } from "./Modal";
import { AirportPicker } from "./AirportPicker";

const CURS = ["USD", "EUR", "GBP", "CHF", "ILS"];
const fmt = (b: Booking) => (b.price ? `${b.cur || "EUR"} ${b.price.toLocaleString("en-US")}` : "");
const LIFTS_OPEN = 8.5, LIFTS_CLOSE = 16.5;
const toH = (t: string) => { const [h, m] = (t || "0:0").split(":").map(Number); return h + (m || 0) / 60; };
/** Ski days from flight times: an hour for the car, the drive, half an hour to gear up; 2.5 h at the airport going home. */
export function skiDays(nights: number, landing: string, takeoff: string, drive: number) {
  const first = Math.max(0, LIFTS_CLOSE - (toH(landing) + 1 + drive + 0.5));
  const last = Math.max(0, Math.min(LIFTS_CLOSE, toH(takeoff) - 2.5 - drive - 1) - LIFTS_OPEN);
  const day = LIFTS_CLOSE - LIFTS_OPEN;
  return Math.round((Math.max(0, nights - 1) + Math.min(1, first / day) + Math.min(1, last / day)) * 4) / 4;
}
const hm = (iso: string) => (iso ? iso.slice(11, 16) : "");
const dm = (iso: string) => (iso ? new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "");
const when = (v?: string) => (v ? new Date(v).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

type Sheet = { editId?: string; more?: boolean; kind: Kind; by: string; for: string[]; price: string; cur: string; ref: string; title: string; airport: string; land: string; takeoff: string };

// Booking, as one package: your own flight first (real options for the trip's dates, then "I booked it"),
// the crew's flights, then the shared parts (lodging with its map right here, car, passes), and what
// it all comes to per person. Every item is logged once and feeds both the arrivals and the costs.
export default function Bookings({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const all = d.bookings || [];
  const list = all.filter((b) => !b.removed);
  const members = store.members;
  const ids = members.map((m) => m.id);
  const me = store.meId || ids[0] || "";
  const name = (id?: string) => members.find((m) => m.id === id)?.name || "Someone";
  const first = (id?: string) => (id === me ? "You" : name(id).split(" ")[0]);
  const cov = coverage(list, ids);
  const [f, setF] = useState<Sheet | null>(null);
  const [dialog, ask] = useConfirm();
  const save = (next: Booking[]) => store.updateDetails((x) => ({ ...x, bookings: next }));
  const r: any = d.locked ? byId(d.locked) : null;
  const nights = tripNights(store.responses, d);
  const out = d.week || "", back = d.week ? addDays(d.week, nights) : "";
  const home = d.home || DEFAULT_HOME;
  const est = useMemo(() => (r ? rankResorts(groupParams(store.responses, d), d).find((x: any) => x.r.id === r.id)?.c : null), [r, store.responses, d]);
  const gateways = useMemo(() => (r ? (AIRPORTS as any[]).map((a) => ({ ...a, hours: driveHours(haversine(r.lat, r.lon, a.lat, a.lon)) }))
    .filter((a) => a.hours <= 4).sort((a, b) => a.hours - b.hours).slice(0, 3) : []), [r]);
  const [ap, setAp] = useState("");
  const gw = gateways.find((a) => a.code === ap) || gateways[0];
  const fl = useFlights(home, gw?.code, out || undefined, back || undefined);
  const curNow = displayCurrency().cur;

  const blank = (kind: Kind, extra: Partial<Sheet> = {}): Sheet => ({ kind, by: "", for: kind === "flight" ? [me] : [], price: "", cur: curNow, ref: "", title: "", airport: gw?.code || "", land: "", takeoff: "", ...extra });
  const openSheet = (kind: Kind, extra: Partial<Sheet> = {}) => { track("booking_sheet_opened", { kind }); setF(blank(kind, { by: kind === "flight" ? me : "", ...extra })); };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f || !f.by) return;
    const per = f.kind === "flight" || f.kind === "pass";
    const title = f.title.trim() || (per && f.for.length === 1 ? `${name(f.for[0])}'s ${LABEL[f.kind].toLowerCase()}` : LABEL[f.kind]);
    const price = f.price ? Math.round(parseFloat(f.price) * 100) / 100 : undefined;
    const b: Booking = { id: f.editId || "b" + Date.now().toString(36), kind: f.kind, title, status: "booked", by: f.by, for: per ? f.for : undefined,
      price: price && price > 0 ? price : undefined, cur: f.cur, ref: f.ref.trim() || undefined,
      ...(f.kind === "flight" ? { airport: f.airport || undefined, land: f.land || undefined, takeoff: f.takeoff || undefined } : {}) };
    track("booking_added", { kind: f.kind, status: "booked", priced: !!price, edit: !!f.editId });
    await save(f.editId ? all.map((x) => (x.id === f.editId ? { ...x, ...b } : x)) : [...all, b]);
    // A flight also lands on my own card, where older screens read the arrival time.
    if (f.kind === "flight" && f.land && f.for.includes(me)) { const m = members.find((x) => x.id === me); if (m) store.updateCard(me, { ...m.card, flight: { airport: f.airport, land: f.land, takeoff: f.takeoff, note: f.ref.slice(0, 60) } }); }
    if (!f.editId) logEvent(store, "booked", { kind: f.kind, title });
    setF(null);
  };
  // One tap: a flight picked from the list is saved as booked, for you and paid by you, with its price
  // and times. Price, confirmation number and who paid can be changed afterwards with Edit.
  const pendKey = `gondola:pendingFlight:${store.trip.id}`;
  const [pending, setPending] = useState<(Partial<Flight> & { gw: string; search?: boolean }) | null>(null);
  useEffect(() => { try { const v = sessionStorage.getItem(pendKey); if (v) setPending(JSON.parse(v)); } catch {} }, [pendKey]);
  const remember = (x: Partial<Flight> & { search?: boolean } | null) => {
    const v = x ? { ...x, gw: gw?.code || "" } : null; setPending(v);
    try { if (v) sessionStorage.setItem(pendKey, JSON.stringify(v)); else sessionStorage.removeItem(pendKey); } catch {}
  };
  const label = (x: Partial<Flight>) => [x.airline || "Flight", x.number].filter(Boolean).join(" ");
  const quickBook = async (x: Partial<Flight> & { gw?: string }) => {
    const airport = x.gw || gw?.code || "";
    const land = (x.at || "").slice(0, 16), takeoff = (x.back || "").slice(0, 16);
    const b: Booking = { id: "b" + Date.now().toString(36), kind: "flight", title: label(x), status: "booked", by: me, for: [me],
      price: x.price && x.price > 0 ? Math.round(x.price) : undefined, cur: "EUR", airport: airport || undefined, land: land || undefined, takeoff: takeoff || undefined };
    track("booking_added", { kind: "flight", status: "booked", priced: !!b.price, quick: true });
    await save([...all, b]);
    const m = members.find((y) => y.id === me); if (m && land) store.updateCard(me, { ...m.card, flight: { airport, land, takeoff, note: label(x).slice(0, 60) } });
    logEvent(store, "booked", { kind: "flight", title: b.title });
    remember(null);
  };
  const [showPick, setShowPick] = useState(false);
  const notNeeded = d.notNeeded || [];
  const skip = (k: "lodging" | "car" | "pass", on: boolean) => { track("booking_not_needed", { kind: k, on }); store.updateDetails((x) => ({ ...x, notNeeded: on ? [...new Set([...(x.notNeeded || []), k])] : (x.notNeeded || []).filter((y) => y !== k) })); };
  const open = stillOpen(list, members, notNeeded);
  const editSheet = (b: Booking) => setF({ editId: b.id, more: true, kind: b.kind, by: b.by || me, for: b.for || [me], price: b.price ? String(b.price) : "", cur: b.cur || curNow, ref: b.ref || "", title: b.title || "", airport: b.airport || "", land: b.land || "", takeoff: b.takeoff || "" });
  const remove = async (b: Booking) => {
    if (!(await ask({ title: `Remove ${b.title}?`, body: <p>It comes off the trip and out of the cost split. The booking itself isn&apos;t cancelled.</p>, yes: "Remove", danger: true }))) return;
    save(all.map((x) => (x.id === b.id ? { ...x, removed: true } : x)));
  };

  const myFlight = list.find((b) => b.kind === "flight" && b.status === "booked" && (b.for || []).includes(me));
  const flights = members.map((m) => ({ m, b: list.find((b) => b.kind === "flight" && b.status === "booked" && (!b.for || !b.for.length || b.for.includes(m.id))), card: m.card.flight }));
  const pp = perPerson(d, members, me, est);
  const shared = (k: Kind) => list.filter((b) => b.kind === k && b.status === "booked");
  const stays = staySearches(d, store.responses, members.length);
  const map = stay22Map(d, store.responses, curNow);
  const others = list.filter((b) => b.kind === "other");
  const aviaAll = gw && out ? aviasalesLink(home, gw.code, out, back, 1) : "";
  // A rider who can't make the locked dates says so here too; the captain sees it on the trip card and in Pick.
  const mine = store.responses.find((x) => x.userId === me);
  const isOwner = members.find((m) => m.id === me)?.role === "owner";
  const lockKey = `${d.locked}|${d.week || ""}`;
  const cant = async (on: boolean) => {
    if (!mine) return;
    if (on && !(await ask({ title: "Can't make it?", body: <p>The captain sees it right away and decides whether to reopen the decision. Nothing you booked is removed.</p>, yes: "I can't make it" }))) return;
    const next: any = { ...mine }; if (on) next.cantGo = lockKey; else delete next.cantGo;
    await store.saveAnswers(clean(next)); track(on ? "cant_make_it" : "can_make_it_again");
    if (on) logEvent(store, "cantgo", { resort: d.locked });
  };

  if (!r) return <section className="sec"><p className="lede">Booking opens once the captain locks a resort.</p></section>;
  return (
    <section className="sec book2">
      {dialog}
      <div className="panel pkg-total">
        <div><span className="k">Your share</span><b>{eur(pp.total)}</b><span className="hint">{pp.booked ? `${eur(pp.booked)} booked so far, the rest estimated` : "per person, estimate until things are booked"}</span></div>
        <span className="hint">{weekLabel(out, nights)} · {r.label}</span>
      </div>

      <div className={`panel left2${open.length ? "" : " done"}`} role="status">
        <span className="j2-i"><Icon name={open.length ? "backpack" : "ok"} size={20} /></span>
        <div className="grow"><b>{open.length ? `Left to book: ${open.join(", ")}` : "Everything is booked"}</b>
          <span className="hint">{open.length ? "Once each part is booked, or marked as not needed, the trip moves on to the countdown." : "The trip is on the countdown now. See you on the mountain."}</span></div>
      </div>

      {/* 1. Your flight */}
      <div className="panel" id="my-flight">
        <h3><Icon name="plane" /> Your flight</h3>
        {myFlight && (
          <div className="sheet-item">
            <span className="grow"><b>{myFlight.airport ? `${myFlight.airport}${myFlight.land ? `, lands ${when(myFlight.land)}` : ""}` : myFlight.title}</b><small>{[!myFlight.land ? "Add when you land, so the crew can plan the pickup" : "", myFlight.airport && myFlight.title && !/'s flight$/.test(myFlight.title) ? myFlight.title : "", myFlight.takeoff ? `Flies home ${when(myFlight.takeoff)}` : "", myFlight.ref || "", myFlight.by && myFlight.by !== me ? `booked by ${first(myFlight.by)}` : ""].filter(Boolean).join(" · ")}</small></span>
            <span className="money">{fmt(myFlight)}</span>
            <button type="button" className="quiet" onClick={() => editSheet(myFlight)}>Edit</button>
            <button type="button" className="quiet" onClick={() => remove(myFlight)}>Remove</button>
          </div>
        )}
        {myFlight && !showPick && <button type="button" className="linklike" onClick={() => setShowPick(true)}>See flight options and prices again</button>}
        {(!myFlight || showPick) && <>
          <details className="homeline">
            <summary>Flying from <b>{homeAirport(home)?.city || home} ({home})</b> · Change</summary>
            <AirportPicker id="f-home" value={d.home || ""} onChange={(c) => c && store.updateDetails((x) => ({ ...x, home: c }))} />
          </details>
          {gateways.length > 1 && <div className="apts" role="radiogroup" aria-label="Airport to fly into">
            {gateways.map((a) => {
              const sd = skiDays(nights, "09:00", "20:00", a.hours);
              return <button key={a.code} type="button" role="radio" aria-checked={gw?.code === a.code} className={`apt${gw?.code === a.code ? " on" : ""}`} onClick={() => setAp(a.code)}>
                <span className="apt-c">{a.code}</span><span className="grow"><b>{a.name}</b><span className="hint">{a.hours} h drive · about {sd} ski days</span></span>
              </button>;
            })}
          </div>}
          {pending && <div className="panel didbook" role="status">
            <span className="j2-i"><Icon name="plane" size={20} /></span>
            <div className="grow"><b>{pending.search ? "Did you book a flight?" : `Did you book ${label(pending)}?`}</b>
              <span className="hint">{pending.search ? `Add when you land and fly home, and the crew can plan the pickup${pending.gw ? ` from ${pending.gw}` : ""}.` : <>Out {dm(pending.at || "")} {hm(pending.at || "")}{pending.back ? ` · back ${dm(pending.back)} ${hm(pending.back)}` : ""}{pending.gw ? ` · ${pending.gw}` : ""}</>}</span>
              <div className="row"><button className="btn small" type="button" onClick={() => { if (pending.search) { openSheet("flight", { airport: pending.gw || gw?.code || "" }); remember(null); } else quickBook(pending); }}><Icon name="check" size={15} /> {pending.search ? "Yes, add it" : "Yes, I booked it"}</button>
                <button className="btn ghost small" type="button" onClick={() => remember(null)}>Not yet</button></div></div>
          </div>}
          <FlightList flights={fl.flights} loading={fl.loading} live={fl.live} gw={gw} onOpen={(x) => remember(x)} onPick={(x) => quickBook(x)} />
          {gw && !fl.loading && !fl.flights.some((x) => x.stops === 0) && <p className="hint nodirect"><Icon name="route" size={14} /> {fl.flights.length ? `No direct flights seen to ${gw.code} for these dates.` : `Direct flights to ${gw.code} may not run on these days.`} A flight with one stop works too, it just takes longer. The other airports above may have direct ones.</p>}
          <div className="btnrow">
            {aviaAll && <a className="btn ghost small" href={aviaAll} target="_blank" rel="noopener noreferrer" onClick={() => { track("flight_search_opened", { site: "aviasales" }); remember({ search: true }); }}>All flights on Aviasales</a>}
            {gw && out && <a className="btn ghost small" href={`https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${home} to ${gw.code} on ${out} through ${back}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => { track("flight_search_opened", { site: "google" }); remember({ search: true }); }}>Google Flights</a>}
          </div>
          {!myFlight && <button className="btn ghost" type="button" onClick={() => openSheet("flight")}>I booked a flight somewhere else</button>}
          {myFlight && <button type="button" className="linklike" onClick={() => setShowPick(false)}>Hide flight options</button>}
        </>}
      </div>

      {/* 2. The crew's flights */}
      <div className="panel">
        <h3>Who flies when</h3>
        <ul className="wholist">
          {flights.map(({ m, b, card }) => (
            <li key={m.id}><span className="av">{(m.name || "?")[0]}</span>
              <span className="grow">{m.name}{m.id === me ? " (you)" : ""}{(() => { const t = b ? [b.airport || card?.airport, (b.land || card?.land) ? `lands ${when(b.land || card?.land)}` : ""].filter(Boolean).join(" · ") : ""; return t ? <small className="hint"> · {t}</small> : null; })()}</span>
              {b ? <span className="tag ok"><Icon name="check" size={13} /> Booked</span> : <span className="tag wait">Not yet</span>}</li>
          ))}
        </ul>
      </div>

      {/* 3. Lodging, shared */}
      <div className="panel">
        <h3><Icon name="house" /> Lodging</h3>
        {shared("lodging").map((b) => <Item key={b.id} b={b} first={first} onRemove={() => remove(b)} />)}
        {!shared("lodging").length && <>
          <p className="hint">Places free for {weekLabel(out, nights)}. Anyone can book and mark it here.</p>
          {map && <iframe className="s22" src={map} title="Places free for your dates" loading="lazy" />}
          {stays.length > 0 && <div className="btnrow">{stays.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}</div>}
        </>}
        {notNeeded.includes("lodging") ? <p className="hint">Marked as sorted already. <button type="button" className="linklike" onClick={() => skip("lodging", false)}>We still need a place</button></p>
          : <div className="row"><button className={shared("lodging").length ? "quiet" : "btn"} type="button" onClick={() => openSheet("lodging")}>{shared("lodging").length ? "Add another place" : "We booked a place"}</button>
            {!shared("lodging").length && <button type="button" className="quiet" onClick={() => skip("lodging", true)}>Already sorted</button>}</div>}
      </div>

      {/* 4. Car and passes */}
      <div className="panel">
        <h3><Icon name="car" /> Car and ski passes</h3>
        {(["car", "pass"] as Kind[]).map((k) => {
          const items = shared(k);
          const done = members.filter((m) => cov[k][m.id]?.done).length;
          const off = notNeeded.includes(k as any);
          return (
            <div className={`xrow2${off ? " off" : ""}`} key={k}>
              <span className="grow"><b>{k === "car" ? "Car" : "Ski passes"}</b><small className="hint">{off ? (k === "car" ? "Not needed" : "Buying them there") : items.length ? items.map((b) => `${b.title}${b.price ? ` · ${fmt(b)}` : ""} · ${first(b.by)}`).join(" · ") : k === "car" ? "Not booked yet" : "Not bought yet"}{!off && k === "pass" && items.length ? ` · ${done} of ${members.length} covered` : ""}</small></span>
              {off ? <button className="quiet" type="button" onClick={() => skip(k as any, false)}>Undo</button> : <>
                {!items.length && <button className="quiet" type="button" onClick={() => skip(k as any, true)}>{k === "car" ? "Not needed" : "Buying there"}</button>}
                <button className="btn ghost small" type="button" onClick={() => openSheet(k, k === "pass" ? { for: ids } : {})}>{items.length ? "Add" : "Mark booked"}</button></>}
            </div>
          );
        })}
      </div>

      {others.length > 0 && <div className="panel"><h3><Icon name="other" /> Also</h3>{others.map((b) => <Item key={b.id} b={b} first={first} onRemove={() => remove(b)} />)}</div>}
      <button type="button" className="linkback" onClick={() => openSheet("other")}>Add something else</button>
      {!isOwner && mine && (mine.cantGo === lockKey
        ? <button type="button" className="quiet" onClick={() => cant(false)}>You said you can&apos;t make it. I can make it after all</button>
        : <button type="button" className="quiet" onClick={() => cant(true)}>I can&apos;t make it</button>)}

      {f && (
        <div className="sheet-bg" onClick={() => setF(null)}>
          <form className="sheet" onSubmit={add} onClick={(e) => e.stopPropagation()} aria-label={`${LABEL[f.kind]} booking`}>
            <div className="sheet-grab" />
            <h3><Icon name={f.kind} /> {f.editId ? `Edit ${f.kind === "flight" ? "your flight" : LABEL[f.kind].toLowerCase()}` : f.kind === "flight" ? "Your flight" : f.kind === "other" ? "Something else" : `${LABEL[f.kind]} booked`}</h3>
            {f.kind === "flight" && !f.editId && <p className="hint">When you land and fly home is all the crew needs to plan the pickup.</p>}
            {f.kind === "flight" && f.editId && <button type="button" className="linklike" onClick={() => { setF(null); setShowPick(true); setTimeout(() => document.getElementById("my-flight")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}>Pick another flight from the options</button>}
            {(f.kind !== "flight" && f.kind !== "pass") && <input className="field" placeholder={f.kind === "lodging" ? "Name of the place" : f.kind === "car" ? "Rental company" : "What"} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} />}
            {f.kind === "flight" && <div className="tgrid flightgrid">
              <label className="fld"><span>Arrival airport</span>
                <select className="field" value={f.airport} onChange={(e) => setF({ ...f, airport: e.target.value })}>
                  {[...new Set([f.airport, ...gateways.map((g) => g.code)])].filter(Boolean).map((c) => <option key={c} value={c}>{gateways.find((g) => g.code === c)?.name || c} ({c})</option>)}
                </select></label>
              <label className="fld"><span>You land</span><input className="field" type="datetime-local" value={f.land} onChange={(e) => setF({ ...f, land: e.target.value })} /></label>
              <label className="fld"><span>You fly home</span><input className="field" type="datetime-local" value={f.takeoff} onChange={(e) => setF({ ...f, takeoff: e.target.value })} /></label>
            </div>}
            {f.kind === "flight" && !f.more && <button type="button" className="linklike" onClick={() => setF({ ...f, more: true })}>Add price, confirmation and who paid (optional)</button>}
            {(f.kind !== "flight" || f.more) && <>
            {(f.kind === "flight" || f.kind === "pass") && (
              <div className="sheet-for"><span>{f.kind === "flight" ? "Who is it for?" : "Who does it cover?"}</span>
                {members.map((m) => {
                  const on = f.for.includes(m.id), had = cov[f.kind]?.[m.id]?.done && !(f.editId && cov[f.kind]?.[m.id]?.b.id === f.editId);
                  return <button type="button" key={m.id} className={"chip pick" + (on ? " on" : "")} aria-pressed={on} title={had ? `${first(m.id)} already has one booked` : undefined}
                    onClick={() => setF({ ...f, for: on ? f.for.filter((x) => x !== m.id) : [...f.for, m.id] })}>{on && <Icon name="check" size={13} />}{first(m.id)}{had ? <small> · has one</small> : ""}</button>;
                })}
              </div>
            )}
            <div className="sheet-two">
              <input className="field" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Price, total" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
              <select className="field" value={f.cur} aria-label="Currency" onChange={(e) => setF({ ...f, cur: e.target.value })}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
            <input className="field" placeholder="Confirmation number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} maxLength={40} />
            <label className="sheet-by">Paid by
              <select className="field" value={f.by} required onChange={(e) => setF({ ...f, by: e.target.value })}>
                <option value="" disabled>Who paid?</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.id === me ? `${m.name} (you)` : m.name}</option>)}
              </select></label>
            </>}
            <button className="btn" type="submit" disabled={!f.by || ((f.kind === "flight" || f.kind === "pass") && f.for.length === 0)}>{f.editId ? "Save" : f.kind === "flight" ? "Save my flight" : "Mark booked"}</button>
          </form>
        </div>
      )}
    </section>
  );
}

function Item({ b, first, onRemove }: { b: Booking; first: (id?: string) => string; onRemove: () => void }) {
  return (
    <div className="sheet-item">
      <span className="grow"><b>{b.title}</b><small>Booked{b.by ? ` by ${first(b.by)}` : ""}{b.ref ? ` · ${b.ref}` : ""}</small></span>
      <span className="money">{fmt(b)}</span>
      <button type="button" className="quiet" onClick={onRemove}>Remove</button>
    </div>
  );
}

// Real return fares for the trip's dates to one airport, cheapest first. "Book" opens Aviasales.
function FlightList({ flights, loading, live, gw, onPick, onOpen }: { flights: Flight[]; loading: boolean; live: boolean; gw: any; onPick: (x: Flight) => void; onOpen: (x: Flight) => void }) {
  if (!gw) return null;
  if (loading) return <p className="hint">Looking for flights to {gw.name} for your dates…</p>;
  if (!live) return <p className="hint">Live fares aren&apos;t connected here. Search the sites below.</p>;
  if (!flights.length) return <p className="hint">No fares seen yet for these exact dates to {gw.code}. The searches below show everything on sale.</p>;
  return (
    <ul className="flist" aria-label={`Flights to ${gw.name} for your dates`}>
      {flights.map((x, i) => (
        <li key={i}>
          <span className="grow"><b>{x.airline || "Flight"}{x.number ? ` ${x.number}` : ""}</b>
            <small className="hint">Out {dm(x.at)} {hm(x.at)}{x.back ? ` · back ${dm(x.back)} ${hm(x.back)}` : ""}{x.stops === 0 ? " · direct" : x.stops ? ` · ${x.stops} stop${x.stops > 1 ? "s" : ""}` : ""}</small></span>
          <b className="money">{eur(x.price)}</b>
          {x.link && <a className="btn small" href={x.link} target="_blank" rel="noopener noreferrer" onClick={() => { track("fare_link_opened", { gw: gw.code, rank: i + 1 }); onOpen(x); }}>Book</a>}
          <button type="button" className="quiet" onClick={() => onPick(x)}>I booked this</button>
        </li>
      ))}
      <li className="hint src">Fares seen in the last few days on Aviasales, per person, return. The price on the site is the real one.</li>
    </ul>
  );
}
