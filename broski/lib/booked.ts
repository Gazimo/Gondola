import type { Booking, Expense, TripDetails, Response } from "./types";
import { byId } from "./engine";

export type Kind = Booking["kind"];
export const KINDS: Kind[] = ["flight", "lodging", "car", "pass", "other"];
export const LABEL: Record<Kind, string> = { flight: "Flight", lodging: "Lodging", car: "Car", pass: "Ski pass", other: "Other" };
export const PLURAL: Record<Kind, string> = { flight: "Flights", lodging: "Lodging", car: "Cars", pass: "Ski passes", other: "Other items" };
/** Icon names for each kind of booking (see components/Icon). */
export const ICON: Record<Kind, string> = { flight: "flight", lodging: "lodging", car: "car", pass: "pass", other: "other" };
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
export function stillOpen(bookings: Booking[], members: { id: string; name: string }[], notNeeded: string[] = []) {
  const ids = members.map((m) => m.id);
  const cov = coverage(bookings, ids);
  const lines: string[] = [];
  for (const k of CHECKLIST) {
    if (notNeeded.includes(k)) continue;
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
      id: "bk:" + b.id, what: b.title, amount: b.price!, cur: b.cur || "EUR", paidBy: b.by!,
      split: b.for && b.for.length ? b.for.filter((i) => ids.includes(i)) : ids, createdAt: "", kind: "expense" as const, fromBooking: true as const,
    }))
    .filter((x) => x.split.length > 0);
}

const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
/** Lodging searches for the locked resort and week, filled with the dates and group size. */
export function staySearches(d: TripDetails, responses: Response[], people: number): [string, string][] {
  const r: any = d.locked ? byId(d.locked) : null;
  if (!r || !d.week) return [];
  const ns = responses.map((x) => +x.nights || 4).sort((p, q) => p - q), m = Math.floor(ns.length / 2);
  const nights = d.nights && d.nights > 0 ? d.nights : ns.length ? Math.round(ns.length % 2 ? ns[m] : (ns[m - 1] + ns[m]) / 2) : 4;
  const out = d.week, back = addDays(d.week, nights), place = encodeURIComponent(r.locality || r.label), n = Math.max(1, people);
  return [
    ["Booking.com", `https://www.booking.com/searchresults.html?ss=${place}&checkin=${out}&checkout=${back}&group_adults=${n}&no_rooms=1`],
    ["Airbnb", `https://www.airbnb.com/s/${place}/homes?checkin=${out}&checkout=${back}&adults=${n}`],
  ];
}
