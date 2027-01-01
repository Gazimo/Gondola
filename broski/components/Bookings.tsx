"use client";
import { useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import type { Booking } from "@/lib/types";
import { byId, weekLabel } from "@/lib/engine";
import { CHECKLIST, ICON, LABEL, PER_RIDER, coverage, staySearches, type Kind } from "@/lib/booked";
import { stay22Map } from "@/lib/affiliate";

const CURS = ["EUR", "USD", "CHF", "GBP", "ILS"];
const fmt = (b: Booking) => (b.price ? `${b.cur || "EUR"} ${b.price.toLocaleString("en-US")}` : "");
type Form = { kind: Kind; by: string; all: boolean; for: string[]; price: string; cur: string; ref: string; title: string };

// The trip's bookings as an itinerary: four rows, each opening a sheet to mark it booked.
// Booked items with a price flow into Costs.
export default function Bookings({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const list = (d.bookings || []).filter((b) => !b.removed);
  const all = d.bookings || [];
  const members = store.members;
  const ids = members.map((m) => m.id);
  const me = store.meId || ids[0] || "";
  const name = (id?: string) => members.find((m) => m.id === id)?.name || "Someone";
  const first = (id?: string) => (id === me ? "You" : name(id).split(" ")[0]);
  const cov = coverage(list, ids);
  const [f, setF] = useState<Form | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const save = (next: Booking[]) => store.updateDetails((x) => ({ ...x, bookings: next }));
  const stays = staySearches(d, store.responses, members.length);
  const map = stay22Map(d, store.responses);

  const open = (kind: Kind) => {
    const per = PER_RIDER.includes(kind);
    const mineOpen = !cov[kind]?.[me]?.done;
    track("booking_sheet_opened", { kind });
    setF({ kind, by: me, all: !per, for: per ? (mineOpen ? [me] : ids.filter((i) => !cov[kind]?.[i]?.done).slice(0, 1)) : [], price: "", cur: "EUR", ref: "", title: "" });
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    const per = PER_RIDER.includes(f.kind);
    const title = f.title.trim() || (per && !f.all && f.for.length === 1 ? `${name(f.for[0])}'s ${LABEL[f.kind].toLowerCase()}` : LABEL[f.kind]);
    const price = f.price ? Math.round(parseFloat(f.price) * 100) / 100 : undefined;
    track("booking_added", { kind: f.kind, status: "booked", priced: !!price });
    save([...all, { id: "b" + Date.now().toString(36), kind: f.kind, title, status: "booked", by: f.by || undefined, for: f.all ? undefined : f.for,
      price: price && price > 0 ? price : undefined, cur: f.cur, ref: f.ref.trim() || undefined }]);
    setF(null);
  };
  const remove = (b: Booking) => save(all.map((x) => (x.id === b.id ? { ...x, removed: true } : x)));

  const rowState = (k: Kind) => {
    const done = members.filter((m) => cov[k][m.id]?.done);
    const items = list.filter((b) => b.kind === k && b.status === "booked");
    const per = PER_RIDER.includes(k);
    const complete = done.length === members.length && members.length > 0;
    const line = complete
      ? (per ? "Everyone's booked" : `Booked by ${first(items[0]?.by)}${items[0]?.price ? ` · ${fmt(items[0])}` : ""}`)
      : per && done.length ? `${done.length} of ${members.length} booked` : "Not booked yet";
    return { done, complete, line, items };
  };
  const rows = CHECKLIST.map((k) => ({ k, ...rowState(k) }));
  const allDone = rows.every((r) => r.complete);
  const r: any = d.locked ? byId(d.locked) : null;
  const days = d.week ? Math.ceil((new Date(d.week + "T00:00:00Z").getTime() - Date.now()) / 864e5) : null;
  const others = list.filter((b) => b.kind === "other");

  return (
    <section className="sec">
      {allDone && r && (
        <div className="tripcard">
          <span className="tc-k">{days != null && days > 0 ? `Starts in ${days} day${days === 1 ? "" : "s"}` : "All booked"}</span>
          <b>{r.label}</b>
          {d.week && <span>{weekLabel(d.week, 4)} · {members.length} riders</span>}
        </div>
      )}
      <ul className="itin">
        {rows.map(({ k, done, complete, line }) => (
          <li key={k}>
            <button type="button" className={"itin-row" + (complete ? " done" : "")} onClick={() => open(k)}>
              <span className="itin-ic" aria-hidden>{ICON[k]}</span>
              <span className="itin-t"><b>{LABEL[k]}</b><small>{line}</small></span>
              <span className="itin-av" aria-hidden>{done.slice(0, 4).map((m) => <i key={m.id}>{(m.name || "?")[0]}</i>)}</span>
              <span className={"itin-st" + (complete ? " ok" : "")} aria-hidden>{complete ? "✓" : "+"}</span>
            </button>
          </li>
        ))}
      </ul>
      {others.length > 0 && <p className="hint">Also: {others.map((b) => `${b.title}${b.price ? ` (${fmt(b)})` : ""}`).join(" · ")}</p>}
      <button type="button" className="linkback" onClick={() => open("other")}>Add something else</button>

      {f && (
        <div className="sheet-bg" onClick={() => setF(null)}>
          <form className="sheet" onSubmit={add} onClick={(e) => e.stopPropagation()} aria-label={`${LABEL[f.kind]} booking`}>
            <div className="sheet-grab" />
            <h3>{ICON[f.kind]} {f.kind === "other" ? "Something else" : LABEL[f.kind]}</h3>
            {list.filter((b) => b.kind === f.kind).map((b) => (
              <div key={b.id} className="sheet-item">
                <span className="grow"><b>{b.title}</b><small>{b.status === "booked" ? "Booked" : "On hold"}{b.by ? ` by ${first(b.by)}` : ""}{b.ref ? ` · ${b.ref}` : ""}</small></span>
                <span className="money">{fmt(b)}</span>
                <button type="button" className="ldel" aria-label={`Remove ${b.title}`} data-armed={armed === b.id ? "1" : ""}
                  onClick={() => { if (armed === b.id) { setArmed(null); remove(b); } else { setArmed(b.id); setTimeout(() => setArmed(null), 3000); } }}>{armed === b.id ? "Remove?" : "×"}</button>
              </div>
            ))}
            {f.kind === "lodging" && map && <iframe className="s22" src={map} title="Places free for your dates" loading="lazy" />}
            {f.kind === "lodging" && stays.length > 0 && <div className="row">{stays.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer">Search {l}</a>)}</div>}
            {(f.kind === "other" || f.title) && <input className="field" placeholder="What" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} />}
            {PER_RIDER.includes(f.kind) ? (
              <div className="sheet-for"><span>For</span>
                {members.map((m) => {
                  const on = f.for.includes(m.id), had = cov[f.kind]?.[m.id]?.done;
                  return <button type="button" key={m.id} className={"chip" + (on ? " on" : "")} aria-pressed={on}
                    onClick={() => setF({ ...f, all: false, for: on ? f.for.filter((x) => x !== m.id) : [...f.for, m.id] })}>{first(m.id)}{had ? " ✓" : ""}</button>;
                })}
              </div>
            ) : null}
            <div className="sheet-two">
              <input className="field" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Price" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
              <select className="field" value={f.cur} aria-label="Currency" onChange={(e) => setF({ ...f, cur: e.target.value })}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
            <input className="field" placeholder="Confirmation number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} maxLength={40} />
            <label className="sheet-by">Paid by
              <select className="field" value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            </label>
            <button className="btn" type="submit" disabled={PER_RIDER.includes(f.kind) && f.for.length === 0}>Mark booked</button>
          </form>
        </div>
      )}
    </section>
  );
}
