import type { Expense } from "./types";

export const DEFAULT_FX: Record<string, number> = { EUR: 1, USD: 1.16, CHF: 0.93, GBP: 0.86, ILS: 4.3 };

/** Who owes whom, in euros, with as few payments as possible. */
export function settleUp(all: Pick<Expense, "amount" | "cur" | "paidBy" | "split" | "kind">[], ids: string[], fx: Record<string, number> = DEFAULT_FX) {
  const toEur = (x: { amount: number; cur: string }) => x.amount / (fx[x.cur] || 1);
  const bal: Record<string, number> = {}; ids.forEach((i) => (bal[i] = 0));
  all.forEach((x) => { const v = toEur(x), sp = x.split.length ? x.split : ids; bal[x.paidBy] = (bal[x.paidBy] || 0) + v; sp.forEach((n) => (bal[n] = (bal[n] || 0) - v / sp.length)); });
  const cred = Object.keys(bal).filter((n) => bal[n] > 0.01).map((n) => ({ n, v: bal[n] }));
  const debt = Object.keys(bal).filter((n) => bal[n] < -0.01).map((n) => ({ n, v: -bal[n] }));
  const out: { from: string; to: string; v: number }[] = []; let i = 0, j = 0;
  while (i < debt.length && j < cred.length) { const m = Math.min(debt[i].v, cred[j].v); out.push({ from: debt[i].n, to: cred[j].n, v: m }); debt[i].v -= m; cred[j].v -= m; if (debt[i].v < 0.01) i++; if (cred[j].v < 0.01) j++; }
  return { settle: out, total: all.filter((x) => x.kind !== "payment").reduce((a, x) => a + toEur(x), 0) };
}
