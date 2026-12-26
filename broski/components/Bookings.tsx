"use client";
import { useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import type { Booking } from "@/lib/types";
import { CHECKLIST, ICON, KINDS, LABEL, PER_RIDER, coverage, stillOpen, staySearches, type Kind } from "@/lib/booked";

const STATUS: Record<Booking["status"], string> = { booked: "✅ Booked", hold: "⏸ On hold", option: "💡 Idea" };
const fmt = (b: Booking) => (b.price ? `${b.cur || "EUR"} ${b.price.toLocaleString("en-US")}` : "");
const CURS = ["EUR", "USD", "CHF", "GBP", "ILS"];

type Form = { kind: Kind; status: Booking["status"]; title: string; by: string; all: boolean; for: string[]; price: string; cur: string; ref: string; when: string; url: string; notes: string };

export default function Bookings({ store }: { store: TripStore }) {
  const list = store.trip.details.bookings || [];
  const members = store.members;
  const ids = members.map((m) => m.id);
  const me = store.meId || ids[0] || "";
  const name = (id?: string) => members.find((m) => m.id === id)?.name || "Someone";
  const [armed, setArmed] = useState<string | null>(null);
  const [f, setF] = useState<Form | null>(null);
  const save = (next: Booking[]) => store.updateDetails((d) => ({ ...d, bookings: next }));
  const toggle = (id: string, removed: boolean) => save(list.map((b) => (b.id === id ? { ...b, removed } : b)));
  const markBooked = (b: Booking) => { track("booking_marked", { kind: b.kind }); save(list.map((x) => (x.id === b.id ? { ...x, status: "booked", by: x.by || me } : x))); };

  const open = (kind: Kind, who = me) => {
    const per = PER_RIDER.includes(kind);
    setF({ kind, status: "booked", title: "", by: who, all: !per, for: per ? [who] : [], price: "", cur: "EUR", ref: "", when: "", url: "", notes: "" });
    setTimeout(() => document.getElementById("bkform")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    const title = f.title.trim() || (PER_RIDER.includes(f.kind) && !f.all && f.for.length === 1 ? `${name(f.for[0])}'s ${LABEL[f.kind].toLowerCase()}` : LABEL[f.kind]);
    const url = /^https?:\/\//.test(f.url) ? f.url : undefined;
    const price = f.price ? Math.round(parseFloat(f.price) * 100) / 100 : undefined;
    track("booking_added", { kind: f.kind, status: f.status, priced: !!price });
    save([...list, {
      id: "b" + Date.now().toString(36), kind: f.kind, title, status: f.status, by: f.by || undefined, for: f.all ? undefined : f.for,
      price: price && price > 0 ? price : undefined, cur: f.cur, ref: f.ref.trim() || undefined, when: f.when || undefined, url, notes: f.notes || undefined,
    }]);
    setF(null);
  };

  const cov = coverage(list, ids);
  const missing = stillOpen(list, members);
  const stays = staySearches(store.trip.details, store.responses, members.length);
  const lodgingOpen = !list.some((b) => !b.removed && b.kind === "lodging" && b.status === "booked");
  const forText = (b: Booking) => (!b.for || !b.for.length || b.for.length === ids.length ? "the crew" : b.for.map(name).join(", "));

  return (
    <section className="sec">
      <div className="panel">
        <h3>What we booked</h3>
        <p className="hint">Mark what you booked, with the price and the confirmation number. Everyone sees what's still open, and booked items with a price go straight into Costs.</p>
        <div className="bkgrid" role="table" aria-label="Who booked what" style={{ gridTemplateColumns: `minmax(70px,1fr) repeat(${CHECKLIST.length}, minmax(0,1fr))` }}>
          <div role="columnheader" />
          {CHECKLIST.map((k) => <div key={k} role="columnheader" className="bkh">{ICON[k]} {LABEL[k]}</div>)}
          {members.map((m) => (
            <div key={m.id} role="row" style={{ display: "contents" }}>
              <div role="rowheader" className="bkn" title={m.name}>{m.id === me ? "You" : (m.name || "?").split(" ")[0]}</div>
              {CHECKLIST.map((k) => {
                const c = cov[k][m.id];
                return c ? (
                  <div key={k} role="cell" className={`bkc ${c.done ? "done" : "hold"}`} title={`${c.b.title}${c.b.by ? ` · booked by ${name(c.b.by)}` : ""}`}>{c.done ? "✅" : "⏸"}</div>
                ) : (
                  <button key={k} role="cell" type="button" className="bkc empty" onClick={() => open(k, m.id)} aria-label={`Add ${LABEL[k].toLowerCase()} for ${m.name}`}>+</button>
                );
              })}
            </div>
          ))}
        </div>
        {lodgingOpen && stays.length > 0 && (
          <div className="bkstay">
            <span>🏠 Find lodging for the crew, with your dates filled in:</span>
            <div className="row">{stays.map(([l, u]) => <a key={l} className="btn ghost small" href={u} target="_blank" rel="noopener noreferrer" aria-label={`Search ${l}`}>{l}</a>)}</div>
          </div>
        )}
        <p className="bkopen">{missing.length ? <>Still open: {missing.join(" · ")}</> : <>Everything's booked 🎉</>}</p>
        <div className="bkquick">
          <button className="btn small" type="button" onClick={() => open("flight")}>✈️ I booked my flight</button>
          <button className="btn ghost small" type="button" onClick={() => open("lodging")}>🏠 Lodging</button>
          <button className="btn ghost small" type="button" onClick={() => open("car")}>🚗 Car</button>
          <button className="btn ghost small" type="button" onClick={() => open("pass")}>🎿 Ski pass</button>
          <button className="btn ghost small" type="button" onClick={() => open("other")}>Something else</button>
        </div>
      </div>

      {f && (
        <form id="bkform" className="panel xform bkform" onSubmit={add}>
          <h3 style={{ gridColumn: "1/-1" }}>{ICON[f.kind]} Add {LABEL[f.kind].toLowerCase()}</h3>
          <select className="field" value={f.kind} aria-label="What" onChange={(e) => { const k = e.target.value as Kind; const per = PER_RIDER.includes(k); setF({ ...f, kind: k, all: !per, for: per ? [f.by || me] : [] }); }}>
            {KINDS.map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
          </select>
          <select className="field" value={f.status} aria-label="Status" onChange={(e) => setF({ ...f, status: e.target.value as Booking["status"] })}>
            <option value="booked">Booked</option><option value="hold">On hold</option><option value="option">Just an idea</option>
          </select>
          <input className="field" style={{ gridColumn: "1/-1" }} placeholder={f.kind === "flight" ? "e.g. TLV → Innsbruck, Sat 06:10" : f.kind === "lodging" ? "e.g. 3-bedroom apartment near the lift" : "Title"} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} />
          <label className="bkl">Booked by
            <select className="field" value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          </label>
          <div className="xsplit" style={{ gridColumn: "1/-1" }}><span className="hint">For</span>
            <label><input type="checkbox" checked={f.all} onChange={() => setF({ ...f, all: !f.all, for: f.all ? [f.by || me] : [] })} /> The whole crew</label>
            {!f.all && members.map((m) => (
              <label key={m.id}><input type="checkbox" checked={f.for.includes(m.id)} onChange={() => setF({ ...f, for: f.for.includes(m.id) ? f.for.filter((x) => x !== m.id) : [...f.for, m.id] })} /> {m.name}</label>
            ))}
          </div>
          <input className="field" type="number" min="0" step="0.01" placeholder="Price paid" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          <select className="field" value={f.cur} aria-label="Currency" onChange={(e) => setF({ ...f, cur: e.target.value })}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
          <input className="field" placeholder="Confirmation number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} maxLength={40} />
          <input className="field" placeholder="When" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} maxLength={60} />
          <input className="field" style={{ gridColumn: "1/-1" }} placeholder="Link (optional)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
          <input className="field" style={{ gridColumn: "1/-1" }} placeholder="Notes: cancellation date, deposit…" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={140} />
          <p className="hint" style={{ gridColumn: "1/-1", margin: 0 }}>{f.status === "booked" && f.price ? `Goes into Costs as paid by ${name(f.by)}, split between ${f.all ? "the whole crew" : f.for.map(name).join(", ") || "nobody yet"}.` : "Add a price and mark it booked to put it into Costs."}</p>
          <div className="row" style={{ gridColumn: "1/-1", gap: 6 }}>
            <button className="btn small" type="submit" disabled={!f.all && f.for.length === 0}>Save</button>
            <button className="btn ghost small" type="button" onClick={() => setF(null)}>Cancel</button>
          </div>
        </form>
      )}

      {KINDS.map((k) => {
        const items = list.filter((b) => b.kind === k);
        if (!items.length) return null;
        return (
          <div key={k} className="sec" style={{ gap: 8 }}>
            <h3>{ICON[k]} {LABEL[k]}</h3>
            {items.map((b) => b.removed ? (
              <div key={b.id} className="hint">Removed: {b.title}. Remember to cancel the actual booking. <button className="btn ghost small" onClick={() => toggle(b.id, false)}>Undo</button></div>
            ) : (
              <div key={b.id} className={`bk ${b.status}`}>
                <div>
                  <div className="k">{STATUS[b.status]}{b.by ? ` · by ${name(b.by)}` : ""} · for {forText(b)}{b.place ? ` · ${b.place}` : ""}</div>
                  <b>{b.url ? <a href={b.url} target="_blank" rel="noopener noreferrer">{b.title}</a> : b.title}</b>
                  {b.when && <div className="hint">{b.when}</div>}
                  {b.ref && <div className="hint">Confirmation <span className="mono">{b.ref}</span></div>}
                  {b.notes && <div className="hint">{b.notes}</div>}
                  {b.status !== "booked" && <button className="btn ghost small" style={{ marginTop: 6 }} type="button" onClick={() => markBooked(b)}>Mark booked</button>}
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="money"><b>{fmt(b)}</b></div>
                  {b.status === "booked" && b.by && b.price ? <div className="hint">in Costs</div> : null}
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
    </section>
  );
}
