import type { TripDetails, Response } from "./types";
import { stillOpen } from "./booked";

export type Stage = "plan" | "book" | "before" | "after";
const DAY = 864e5;

/** Trip length in nights: fixed at the lock, otherwise the crew's middle answer (the same rule the ranking uses), 4 if nobody answered. */
export function tripNights(resps: Pick<Response, "nights">[], d?: Pick<TripDetails, "nights">) {
  if (d?.nights && d.nights > 0) return d.nights;
  const n = resps.map((r) => +r.nights).filter((x) => x > 0).sort((a, b) => a - b);
  if (!n.length) return 4;
  const m = Math.floor(n.length / 2);
  return Math.round(n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2);
}

/** Where the trip stands: planning until the captain locks a resort, then booking until everything is booked
 *  (however close the dates are, even once they've come), then the trip itself, and after it ends. */
export function tripStage(d: TripDetails, members: { id: string; name: string }[], resps: Pick<Response, "nights">[], now = new Date()): { stage: Stage; daysToGo?: number } {
  if (!d.locked) return { stage: "plan" };
  if (!d.week) return { stage: "book" };
  const start = Date.parse(d.week + "T00:00:00Z");
  if (isNaN(start)) return { stage: "book" };
  const end = start + tripNights(resps, d) * DAY;
  const t = now.getTime();
  const daysToGo = Math.ceil((start - t) / DAY);
  if (t > end + DAY) return { stage: "after" };
  // Ski only once everything is booked. Dates that have come with flights still open stay on Book.
  if (stillOpen(d.bookings || [], members, d.notNeeded).length === 0) return { stage: "before", daysToGo };
  return { stage: "book", daysToGo };
}

export const ALL_TABS: Record<string, string> = {
  survey: "Survey", rank: "Resort", resorts: "Resorts", travel: "Travel", bookings: "Booked", costs: "Costs", crew: "Crew", snow: "Snow",
};
/** Tabs that only make sense once the resort is locked. */
export const AFTER_LOCK = ["bookings", "travel", "snow", "costs"];

/** Tab order for a stage: what matters now first; the planning tabs stay reachable at the end. */
export function tabsFor(stage: Stage): string[] {
  switch (stage) {
    case "plan": return ["survey", "rank", "resorts", "crew", ...AFTER_LOCK];
    case "book": return ["bookings", "travel", "costs", "crew", "snow", "rank", "survey", "resorts"];
    case "before": return ["snow", "travel", "bookings", "crew", "costs", "rank", "survey", "resorts"];
    case "after": return ["costs", "bookings", "crew", "snow", "travel", "rank", "survey", "resorts"];
  }
}
export const homeTab = (stage: Stage) => tabsFor(stage)[0];
