"use client";
import { useEffect, useMemo, useState } from "react";
import type { TripStore } from "@/lib/useTrip";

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
  const { settle, total } = useMemo(() => {
    const bal: Record<string, number> = {}; ids.forEach((i) => (bal[i] = 0));
    store.expenses.forEach((x) => { const v = toEur(x), sp = x.split.length ? x.split : ids; bal[x.paidBy] = (bal[x.paidBy] || 0) + v; sp.forEach((n) => (bal[n] = (bal[n] || 0) - v / sp.length)); });
    const cred = Object.keys(bal).filter((n) => bal[n] > 0.01).map((n) => ({ n, v: bal[n] }));
    const debt = Object.keys(bal).filter((n) => bal[n] < -0.01).map((n) => ({ n, v: -bal[n] }));
    const out: string[] = []; let i = 0, j = 0;
    while (i < debt.length && j < cred.length) { const m = Math.min(debt[i].v, cred[j].v); out.push(`${name(debt[i].n)} owes ${name(cred[j].n)} ${money(m)}`); debt[i].v -= m; cred[j].v -= m; if (debt[i].v < 0.01) i++; if (cred[j].v < 0.01) j++; }
    return { settle: out, total: store.expenses.reduce((a, x) => a + toEur(x), 0) };
  }, [store.expenses, fx, ids.join(",")]); // eslint-disable-line

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(parseFloat(f.amount) * 100) / 100;
    if (!f.what.trim() || !(amount > 0)) { setStatus("Add a description and an amount."); return; }
    try { await store.addExpense({ what: f.what.trim(), amount, cur: f.cur, paidBy: f.paidBy, split: f.split.length ? f.split : ids }); setF({ ...f, what: "", amount: "" }); setStatus("Added."); }
    catch { setStatus("Couldn't save."); }
  };

  return (
    <section className="sec">
      <div className="panel">
        <h3>💸 Expense log</h3>
        <form className="xform" onSubmit={add}>
          <input className="field" placeholder="What (e.g. Fuel)" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} maxLength={80} />
          <input className="field" type="number" min="0" step="0.01" placeholder="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <select className="field" value={f.cur} onChange={(e) => setF({ ...f, cur: e.target.value })}>{["EUR", "USD", "CHF", "GBP", "ILS"].map((c) => <option key={c}>{c}</option>)}</select>
          <select className="field" value={f.paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })} aria-label="Paid by">{store.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          <div className="xsplit"><span className="hint">Split between</span>
            {store.members.map((m) => (
              <label key={m.id}><input type="checkbox" checked={f.split.includes(m.id)} onChange={() => setF({ ...f, split: f.split.includes(m.id) ? f.split.filter((x) => x !== m.id) : [...f.split, m.id] })} /> {m.name}</label>
            ))}</div>
          <button className="btn small" type="submit">Add expense</button>
          <span className="hint">{status}</span>
        </form>
        <div className="xlist">
          {store.expenses.length === 0 && <p className="hint">No expenses logged yet.</p>}
          {[...store.expenses].reverse().map((x) => (
            <div className="xrow" key={x.id}>
              <span>{x.what} · paid by {name(x.paidBy)} · split {x.split.length} ways</span>
              <span className="n">{x.cur !== "EUR" ? `${x.cur} ${x.amount.toFixed(2)} ≈ ` : ""}{money(toEur(x))}</span>
              <button type="button" aria-label={`Delete ${x.what}`} onClick={() => { if (armed === x.id) { setArmed(null); store.deleteExpense(x.id); } else { setArmed(x.id); setTimeout(() => setArmed(null), 3000); } }}>{armed === x.id ? "Delete?" : "×"}</button>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 14 }}>Who owes whom</h3>
        <div className="hint">{settle.length ? settle.map((s) => <div key={s}>{s}</div>) : "All square."}
          <div style={{ opacity: 0.8 }}>Total {money(total)}{live ? "" : " · fallback exchange rates"}</div></div>
      </div>
    </section>
  );
}
