import type { Booking, Expense } from "./types";

export type Kind = Booking["kind"];
export const KINDS: Kind[] = ["flight", "lodging", "car", "pass", "other"];
export const LABEL: Record<Kind, string> = { flight: "Flight", lodging: "Lodging", car: "Car", pass: "Ski pass", other: "Other" };
export const PLURAL: Record<Kind, string> = { flight: "Flights", lodging: "Lodging", car: "Cars", pass: "Ski passes", other: "Other items" };
export const ICON: Record<Kind, string> = { flight: "✈️", lodging: "🏠", car: "🚗", pass: "🎿", other: "🧾" };
/** Each rider needs their own; the rest is one for the crew. */
export const PER_RIDER: Kind[] = ["flight", "pass"];
export const CHECKLIST: Kind[] = ["flight", "lodging", "car", "pass"];

const live = (b: Booking) => !b.removed;
export const covers = (b: Booking, id: string) => !b.for || b.for.length === 0 || b.for.includes(id);

/** For each checklist kind and rider: the booking that covers them, if any, and whether it is confirmed. */
export function coverage(bookings: Booking[], ids: string[]) {
  const out = {} as Record<Kind, Record<string, { b: Booking; done: boolean } | undefined>>;
  for (const k of CHECKLIST) {
    out[k] = {};
    const list = bookings.filter((b) => live(b) && b.kind === k);
    for (const id of ids) {
      const done = list.find((b) => b.status === "booked" && covers(b, id));
      const any = done || list.find((b) => covers(b, id));
      out[k][id] = any ? { b: any, done: !!done } : undefined;
    }
  }
  return out;
}

/** Plain lines saying what is still not booked, e.g. "Sam's flight", "Ski passes for everyone". */
export function stillOpen(bookings: Booking[], members: { id: string; name: string }[]) {
  const ids = members.map((m) => m.id);
  const cov = coverage(bookings, ids);
  const lines: string[] = [];
  for (const k of CHECKLIST) {
    const missing = members.filter((m) => !cov[k][m.id]?.done);
    if (!missing.length) continue;
    const label = LABEL[k].toLowerCase();
    if (!PER_RIDER.includes(k)) { lines.push(label[0].toUpperCase() + label.slice(1)); continue; }
    if (missing.length === members.length && members.length > 1) lines.push(`${PLURAL[k]} for everyone`);
    else lines.push(missing.map((m) => `${m.name}'s ${label}`).join(", "));
  }
  return lines;
}

/** Booked items with a price and a payer count as expenses in the cost split. */
export function bookingExpenses(bookings: Booking[], ids: string[]): (Expense & { fromBooking: true })[] {
  return bookings
    .filter((b) => live(b) && b.status === "booked" && b.by && b.price && b.price > 0)
    .map((b) => ({
      id: "bk:" + b.id, what: `${ICON[b.kind]} ${b.title}`, amount: b.price!, cur: b.cur || "EUR", paidBy: b.by!,
      split: b.for && b.for.length ? b.for.filter((i) => ids.includes(i)) : ids, createdAt: "", kind: "expense" as const, fromBooking: true as const,
    }))
    .filter((x) => x.split.length > 0);
}
