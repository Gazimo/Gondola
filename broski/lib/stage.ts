import type { TripDetails, Response } from "./types";
import { stillOpen } from "./booked";

export type Stage = "plan" | "book" | "before" | "after";
const DAY = 864e5;

/** Trip length in nights: the middle answer from the crew, 4 if nobody answered. */
export function tripNights(resps: Pick<Response, "nights">[]) {
  const n = resps.map((r) => r.nights).filter((x) => x > 0).sort((a, b) => a - b);
  return n.length ? n[Math.floor((n.length - 1) / 2)] : 4;
}

/** Where the trip stands: planning until the captain locks a resort, then booking, the last two weeks (or once all is booked), and after it ends. */
export function tripStage(d: TripDetails, members: { id: string; name: string }[], resps: Pick<Response, "nights">[], now = new Date()): { stage: Stage; daysToGo?: number } {
  if (!d.locked) return { stage: "plan" };
  if (!d.week) return { stage: "book" };
  const start = Date.parse(d.week + "T00:00:00Z");
  if (isNaN(start)) return { stage: "book" };
  const end = start + tripNights(resps) * DAY;
  const t = now.getTime();
  const daysToGo = Math.ceil((start - t) / DAY);
  if (t > end + DAY) return { stage: "after" };
  if (daysToGo <= 14 || stillOpen(d.bookings || [], members).length === 0) return { stage: "before", daysToGo };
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
    case "book": return ["bookings", "travel", "costs", "snow", "crew", "rank", "survey", "resorts"];
    case "before": return ["snow", "travel", "bookings", "costs", "crew", "rank", "survey", "resorts"];
    case "after": return ["costs", "bookings", "crew", "snow", "travel", "rank", "survey", "resorts"];
  }
}
export const homeTab = (stage: Stage) => tabsFor(stage)[0];
