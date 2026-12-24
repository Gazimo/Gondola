import { byId, weekLabel } from "./engine";
import type { TripStore } from "./useTrip";

// A small picture of the trip, so we can tell riders what changed: live while they're on the
// page, and "since you were last here" when they come back. Kept in this browser only.
export type Snap = {
  members: string[]; answered: Record<string, string>; vetoes: Record<string, string>; votes?: Record<string, string>;
  stage: string; shortlist: number; locked?: string; week?: string;
  bookings: string[]; expenses: string[]; flights: string[]; portraits: Record<string, string>;
};

export function snap(s: TripStore): Snap {
  const d = s.trip.details;
  return {
    members: s.members.map((m) => m.id),
    answered: Object.fromEntries(s.responses.map((r) => [r.userId, JSON.stringify({ ...r, name: "" })])),
    vetoes: Object.fromEntries(Object.entries(d.vetoes || {}).filter(([, v]) => v)) as Record<string, string>,
    votes: Object.fromEntries(Object.entries(d.votes || {}).filter(([, v]) => v?.length).map(([k, v]) => [k, [...v].sort().join(",")])),
    stage: d.stage || "survey", shortlist: (d.shortlist || []).length, locked: d.locked, week: d.week,
    bookings: (d.bookings || []).map((b) => b.id), expenses: s.expenses.map((e) => e.id),
    flights: s.members.filter((m) => m.card.flight?.land).map((m) => m.id + m.card.flight!.land),
    portraits: Object.fromEntries(s.members.filter((m) => m.card.avatar).map((m) => [m.id, m.card.avatar!])),
  };
}

export type Change = { text: string; tab: string };

export function changes(a: Snap, b: Snap, s: TripStore): Change[] {
  const me = s.meId;
  const name = (id: string) => s.members.find((m) => m.id === id)?.name || "Someone";
  const out: Change[] = [];
  for (const id of b.members) if (!a.members.includes(id) && id !== me) out.push({ text: `${name(id)} joined the trip`, tab: "survey" });
  for (const [id, v] of Object.entries(b.answered)) {
    if (id === me) continue;
    if (!(id in a.answered)) out.push({ text: `${name(id)} answered the survey`, tab: "rank" });
    else if (a.answered[id] !== v) out.push({ text: `${name(id)} changed their answers`, tab: "rank" });
  }
  if (b.stage === "shortlist" && a.stage !== "shortlist" && !b.locked) out.push({ text: "The resort vote is open: 2 thumbs-up and 1 veto each", tab: "rank" });
  for (const [id, v] of Object.entries(b.votes || {})) if (id !== me && (a.votes || {})[id] !== v) out.push({ text: `${name(id)} voted on the resorts`, tab: "rank" });
  for (const [id, r] of Object.entries(b.vetoes)) if (id !== me && a.vetoes[id] !== r) out.push({ text: `${name(id)} vetoed ${byId(r)?.label || "a resort"}`, tab: "rank" });
  if (b.locked && b.locked !== a.locked) out.push({ text: `Locked in: ${byId(b.locked)?.label || "the resort"}`, tab: "travel" });
  if (b.week && b.week !== a.week) out.push({ text: `The week is set: ${weekLabel(b.week, 7)}`, tab: "travel" });
  const nb = b.bookings.filter((x) => !a.bookings.includes(x)).length;
  if (nb) out.push({ text: nb === 1 ? "A new booking was added" : `${nb} new bookings were added`, tab: "bookings" });
  const ne = b.expenses.filter((x) => !a.expenses.includes(x)).length;
  if (ne) out.push({ text: ne === 1 ? "A new cost was logged" : `${ne} new costs were logged`, tab: "costs" });
  const nf = b.flights.filter((x) => !a.flights.includes(x) && !x.startsWith(me || "~")).length;
  if (nf) out.push({ text: nf === 1 ? "A rider added their flight" : `${nf} riders added their flights`, tab: "travel" });
  for (const [id, p] of Object.entries(b.portraits)) if (id !== me && a.portraits[id] !== p) out.push({ text: `${name(id)} has a new portrait`, tab: "crew" });
  return out;
}

const KEY = (trip: string) => `gondola-seen:${trip}`;
export const loadSeen = (trip: string): Snap | null => { try { const v = localStorage.getItem(KEY(trip)); return v ? JSON.parse(v) : null; } catch { return null; } };
export const saveSeen = (trip: string, sn: Snap) => { try { localStorage.setItem(KEY(trip), JSON.stringify(sn)); } catch {} };
