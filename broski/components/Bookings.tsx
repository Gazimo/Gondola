"use client";
import { useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import type { Booking } from "@/lib/types";

const KIND: Record<Booking["kind"], string> = { flight: "✈️ Flights", car: "🚗 Car", lodging: "🏠 Lodging" };
const STATUS: Record<Booking["status"], string> = { booked: "✅ Booked", hold: "⏸ On hold", option: "Option" };
const fmt = (b: Booking) => (b.price ? `${b.cur || "EUR"} ${b.price.toLocaleString("en-US")}` : "");

export default function Bookings({ store }: { store: TripStore }) {
  const list = store.trip.details.bookings || [];
  const [armed, setArmed] = useState<string | null>(null);
  const [f, setF] = useState({ kind: "lodging", title: "", place: "", when: "", price: "", cur: "EUR", url: "", status: "booked", notes: "" });
  const save = (next: Booking[]) => store.updateDetails((d) => ({ ...d, bookings: next }));
  const toggle = (id: string, removed: boolean) => save(list.map((b) => (b.id === id ? { ...b, removed } : b)));
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    const url = /^https?:\/\//.test(f.url) ? f.url : undefined;
    track("booking_added", { kind: f.kind });
    save([...list, { id: "b" + Date.now().toString(36), kind: f.kind as Booking["kind"], title: f.title.trim(), place: f.place || undefined, when: f.when || undefined, price: f.price ? +f.price : undefined, cur: f.cur, url, status: f.status as Booking["status"], notes: f.notes || undefined }]);
    setF({ ...f, title: "", place: "", when: "", price: "", url: "", notes: "" });
  };

  return (
    <section className="sec">
      {(["flight", "car", "lodging"] as const).map((k) => {
        const items = list.filter((b) => b.kind === k);
        if (!items.length) return null;
        return (
          <div key={k} className="sec" style={{ gap: 8 }}>
            <h3>{KIND[k]}</h3>
            {items.map((b) => b.removed ? (
              <div key={b.id} className="hint">Removed: {b.title}. Remember to cancel the actual booking. <button className="btn ghost small" onClick={() => toggle(b.id, false)}>Undo</button></div>
            ) : (
              <div key={b.id} className={`bk ${b.status}`}>
                <div>
                  <div className="k">{STATUS[b.status]}{b.place ? ` · ${b.place}` : ""}</div>
                  <b>{b.url ? <a href={b.url} target="_blank" rel="noopener noreferrer">{b.title}</a> : b.title}</b>
                  {b.when && <div className="hint">{b.when}</div>}
                  {b.notes && <div className="hint">{b.notes}</div>}
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="money"><b>{fmt(b)}</b></div>
                  <button className="ldel" data-armed={armed === b.id ? "1" : ""} aria-label={`Remove ${b.title}`}
                    onClick={() => { if (armed === b.id) { setArmed(null); toggle(b.id, true); } else { setArmed(b.id); setTimeout(() => setArmed(null), 3000); } }}>
                    {armed === b.id ? "Remove?" : "×"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        );
      })}
      <form className="panel xform" onSubmit={add}>
        <h3 style={{ gridColumn: "1/-1" }}>Add a booking</h3>
        <select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="flight">Flight</option><option value="car">Car</option><option value="lodging">Lodging</option></select>
        <select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="booked">Booked</option><option value="hold">On hold</option><option value="option">Option</option></select>
        <input className="field" style={{ gridColumn: "1/-1" }} placeholder="Title (e.g. 2-bedroom apartment)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} required />
        <input className="field" placeholder="Where" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} />
        <input className="field" placeholder="When" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />
        <input className="field" type="number" min="0" step="0.01" placeholder="Price" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        <select className="field" value={f.cur} onChange={(e) => setF({ ...f, cur: e.target.value })}>{["EUR", "USD", "CHF", "GBP", "ILS"].map((c) => <option key={c}>{c}</option>)}</select>
        <input className="field" style={{ gridColumn: "1/-1" }} placeholder="Link (optional)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
        <input className="field" style={{ gridColumn: "1/-1" }} placeholder="Notes: cancellation date, deposit…" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <button className="btn small" type="submit">Add</button>
      </form>
    </section>
  );
}
