"use client";
import { useEffect, useMemo, useState } from "react";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { bookingExpenses } from "@/lib/booked";

const ways = (n: number) => (n === 1 ? "for one person" : `split ${n} ways`);
const money = (v: number) => "€" + v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Costs({ store }: { store: TripStore }) {
  const [fx, setFx] = useState<Record<string, number>>({ EUR: 1, USD: 1.16, CHF: 0.93, GBP: 0.86, ILS: 4.3 });
  const [live, setLive] = useState(false);
  const ids = store.members.map((m) => m.id);
  const name = (id: string) => store.members.find((m) => m.id === id)?.name || "Someone";
  const [f, setF] = useState({ what: "", amount: "", cur: "EUR", paidBy: store.meId || ids[0] || "", split: ids });
  const [armed, setArmed] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => { fetch("/api/fx").then((r) => r.json()).then((j) => { setFx(j); setLive(!!j.live); }).catch(() => {}); }, []);
  useEffect(() => { setF((x) => ({ ...x, split: x.split.length ? x.split : ids, paidBy: x.paidBy || store.meId || ids[0] || "" })); }, [ids.join(",")]); // eslint-disable-line

  const toEur = (x: { amount: number; cur: string }) => x.amount / (fx[x.cur] || 1);
  const fromBookings = useMemo(() => bookingExpenses(store.trip.details.bookings || [], ids), [store.trip.details.bookings, ids.join(",")]); // eslint-disable-line
  const all = useMemo(() => [...fromBookings, ...store.expenses], [fromBookings, store.expenses]);
  const { settle, total } = useMemo(() => {
    const bal: Record<string, number> = {}; ids.forEach((i) => (bal[i] = 0));
    all.forEach((x) => { const v = toEur(x), sp = x.split.length ? x.split : ids; bal[x.paidBy] = (bal[x.paidBy] || 0) + v; sp.forEach((n) => (bal[n] = (bal[n] || 0) - v / sp.length)); });
    const cred = Object.keys(bal).filter((n) => bal[n] > 0.01).map((n) => ({ n, v: bal[n] }));
    const debt = Object.keys(bal).filter((n) => bal[n] < -0.01).map((n) => ({ n, v: -bal[n] }));
    const out: { from: string; to: string; v: number }[] = []; let i = 0, j = 0;
    while (i < debt.length && j < cred.length) { const m = Math.min(debt[i].v, cred[j].v); out.push({ from: debt[i].n, to: cred[j].n, v: m }); debt[i].v -= m; cred[j].v -= m; if (debt[i].v < 0.01) i++; if (cred[j].v < 0.01) j++; }
    return { settle: out, total: all.filter((x) => x.kind !== "payment").reduce((a, x) => a + toEur(x), 0) };
  }, [all, fx, ids.join(",")]); // eslint-disable-line

  const [pay, setPay] = useState<{ from: string; to: string; amount: string; cur: string } | null>(null);
  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault(); if (!pay) return;
    const amount = Math.round(parseFloat(pay.amount) * 100) / 100;
    if (!(amount > 0) || pay.from === pay.to) { setStatus("Pick two people and an amount."); return; }
    try { await store.addExpense({ what: `${name(pay.from)} paid ${name(pay.to)} back`, amount, cur: pay.cur, paidBy: pay.from, split: [pay.to], kind: "payment" }); setPay(null); setStatus("Payment recorded."); }
    catch { setStatus("Couldn't save."); }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(parseFloat(f.amount) * 100) / 100;
    if (!f.what.trim() || !(amount > 0)) { setStatus("Add a description and an amount."); return; }
    try { await store.addExpense({ what: f.what.trim(), amount, cur: f.cur, paidBy: f.paidBy, split: f.split.length ? f.split : ids }); setF({ ...f, what: "", amount: "" }); setStatus("Added."); track("expense_added", { split: (f.split.length || ids.length) }); }
    catch { setStatus("Couldn't save."); }
  };

  return (
    <section className="sec">
      <div className="panel">
        <h3>💸 Expense log</h3>
        {fromBookings.length > 0 && <p className="hint">Booked items with a price are counted here already. Add only what's not in What we booked, like fuel or groceries.</p>}
        <form className="xform" onSubmit={add}>
          <input className="field" placeholder="What (e.g. Fuel)" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} maxLength={80} />
          <input className="field" type="number" min="0" step="0.01" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <select className="field" value={f.cur} onChange={(e) => setF({ ...f, cur: e.target.value })}>{["EUR", "USD", "CHF", "GBP", "ILS"].map((c) => <option key={c}>{c}</option>)}</select>
          <select className="field" value={f.paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })} aria-label="Paid by">{store.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          <div className="xsplit"><span className="hint">Split between</span>
            {store.members.map((m) => (
              <label key={m.id}><input type="checkbox" checked={f.split.includes(m.id)} onChange={() => setF({ ...f, split: f.split.includes(m.id) ? f.split.filter((x) => x !== m.id) : [...f.split, m.id] })} /> {m.name}</label>
            ))}</div>
          <button className="btn small" type="submit">Add an expense</button>
          <span className="hint">{status}</span>
        </form>
        <div className="xlist">
          {all.length === 0 && <p className="hint">No expenses logged yet.</p>}
          {fromBookings.map((x) => (
            <div className="xrow" key={x.id}>
              <span>{x.what} · paid by {name(x.paidBy)} · {ways(x.split.length)} <span className="chip">from What we booked</span></span>
              <span className="n">{x.cur !== "EUR" ? `${x.cur} ${x.amount.toFixed(2)} ≈ ` : ""}{money(toEur(x))}</span>
              <span />
            </div>
          ))}
          {[...store.expenses].reverse().map((x) => (
            <div className="xrow" key={x.id}>
              <span>{x.kind === "payment" ? <b className="up">💸 {x.what}</b> : <>{x.what} · paid by {name(x.paidBy)} · {ways(x.split.length)}</>}</span>
              <span className="n">{x.cur !== "EUR" ? `${x.cur} ${x.amount.toFixed(2)} ≈ ` : ""}{money(toEur(x))}</span>
              <button type="button" aria-label={`Delete ${x.what}`} onClick={() => { if (armed === x.id) { setArmed(null); store.deleteExpense(x.id); } else { setArmed(x.id); setTimeout(() => setArmed(null), 3000); } }}>{armed === x.id ? "Delete?" : "×"}</button>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 14 }}>Who owes whom</h3>
        <div className="hint">{settle.length ? settle.map((s) => (
          <div className="row" key={s.from + s.to}>
            <span>{name(s.from)} owes {name(s.to)} <b className="money">{money(s.v)}</b>{fx.ILS ? ` (≈ ₪${Math.round(s.v * fx.ILS).toLocaleString("en-US")})` : ""}</span>
            <button className="btn ghost small" type="button" onClick={() => setPay({ from: s.from, to: s.to, amount: s.v.toFixed(2), cur: "EUR" })}>Mark paid</button>
          </div>
        )) : "All square."}
          <div style={{ opacity: 0.8 }}>Total spent {money(total)}{live ? "" : " · fallback exchange rates"}</div></div>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn ghost small" type="button" onClick={() => setPay({ from: store.meId || ids[0] || "", to: ids.find((i) => i !== store.meId) || "", amount: "", cur: "EUR" })}>Record a payment</button>
        </div>
        {pay && (
          <form className="xform" onSubmit={recordPayment} aria-label="Record a payment">
            <select className="field" value={pay.from} onChange={(e) => setPay({ ...pay, from: e.target.value })} aria-label="Who paid">{store.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            <span className="hint">paid</span>
            <select className="field" value={pay.to} onChange={(e) => setPay({ ...pay, to: e.target.value })} aria-label="Who got paid">{store.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            <input className="field" type="number" min="0" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} aria-label="Amount" />
            <select className="field" value={pay.cur} onChange={(e) => setPay({ ...pay, cur: e.target.value })} aria-label="Currency">{["EUR", "USD", "CHF", "GBP", "ILS"].map((c) => <option key={c}>{c}</option>)}</select>
            <button className="btn small" type="submit">Save payment</button>
            <button className="btn ghost small" type="button" onClick={() => setPay(null)}>Cancel</button>
          </form>
        )}
      </div>
    </section>
  );
}
