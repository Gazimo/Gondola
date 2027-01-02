import { DEFAULT_HOME } from "@/lib/home";
import { byId, groupParams, rankResorts, weekLabel, windowLabel, eur, dayLabel } from "./engine";
import { tripNights, tripStage } from "./stage";
import { coverage, stillOpen } from "./booked";
import type { Member, Response, TripDetails, Booking } from "./types";

// One picture of the trip, the same everywhere (the trip's side column, the top on a phone, the invite
// preview, the home page): where, when, who, what it costs each person, and my next step.
// A field that isn't decided yet says where it stands, never just "not picked yet".
export type Field = { v: string; sub?: string };
export type Next = { text: string; to?: "survey" | "pick" | "book" | "snow" | "costs" | "invite"; done?: boolean };
export type Summary = { title: string; where: Field; when: Field; who: Field; cost: Field; flight: Field; stay: Field; next: Next; stage: "prefs" | "decide" | "book" | "trip" | "after" };

// "Sat 20 Feb, 06:10" from a booking's local "2027-02-20T06:10" (no time zone shift: it's the airport's own clock).
export function clock(s?: string) {
  if (!s) return "";
  const [d, t] = s.split("T");
  return t ? `${dayLabel(d)}, ${t.slice(0, 5)}` : dayLabel(d);
}
const liveBooked = (d: TripDetails) => (d.bookings || []).filter((b) => !b.removed && b.status === "booked");

/** My own flight, as the card shows it: where I fly and when I leave and land, or that it isn't booked yet. */
export function flightField(d: TripDetails, meId: string | null, allIds: string[]): Field {
  const f = liveBooked(d).find((b) => b.kind === "flight" && meId && (b.for && b.for.length ? b.for.includes(meId) : b.by === meId || allIds.length === 1));
  if (!f) return { v: "Not booked yet", sub: d.locked ? "Book it in the Book step" : undefined };
  const home = d.home || DEFAULT_HOME;
  // The route: the arrival airport if it was logged, else the booking's own title ("LHR → Innsbruck").
  const route = f.airport ? `${home} → ${f.airport}` : /→|->/.test(f.title) ? f.title : `${home} → ${f.title}`;
  const v = f.takeoff ? `${route}, ${clock(f.takeoff)}` : f.land ? `${route}, lands ${clock(f.land)}` : route;
  return { v, sub: f.takeoff && f.land ? `Lands ${clock(f.land).split(", ")[1] || ""}${f.ref ? ` · ${f.ref}` : ""}` : f.ref || undefined };
}

/** Where the crew sleeps: the booked lodging, or that it isn't booked yet. */
export function stayField(d: TripDetails, members: Member[]): Field {
  const l = liveBooked(d).find((b) => b.kind === "lodging");
  if (!l) return { v: "Not booked yet", sub: "Anyone in the crew can book it" };
  const by = members.find((m) => m.id === l.by)?.name?.split(" ")[0];
  return { v: l.title, sub: [l.place, by ? `Booked by ${by}` : ""].filter(Boolean).join(" · ") || undefined };
}

const first = (n?: string) => (n || "?").split(" ")[0];
const list = (names: string[]) => (names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`);

/** Each rider's share of what's booked, and the estimate for what isn't yet. */
export function perPerson(d: TripDetails, members: { id: string }[], meId: string | null, est?: any) {
  const ids = members.map((m) => m.id);
  const me = meId && ids.includes(meId) ? meId : ids[0];
  const live = (d.bookings || []).filter((b) => !b.removed && b.status === "booked");
  let booked = 0;
  live.forEach((b) => {
    if (!b.price) return;
    const who = b.for && b.for.length ? b.for.filter((i) => ids.includes(i)) : ids;
    if (me && who.includes(me)) booked += b.price / Math.max(1, who.length);
  });
  if (!est) return { booked, total: booked, estimate: false };
  const cov = coverage(live, ids);
  const part: Record<string, number> = { flight: est.flight || 0, lodging: est.lodge || 0, car: est.transfer || 0, pass: est.pass || 0 };
  let rest = (est.food || 0) + (est.rent || 0);
  (Object.keys(part) as Booking["kind"][]).forEach((k) => { if (!me || !cov[k]?.[me]?.done) rest += part[k]; });
  return { booked, total: Math.round(booked + rest), estimate: true };
}

export function summarize(o: { name: string; d: TripDetails; members: Member[]; responses: Response[]; meId: string | null; now?: Date }): Summary {
  const { d, members, responses, meId } = o;
  const me = members.find((m) => m.id === meId);
  const isOwner = me?.role === "owner";
  const captain = first(members.find((m) => m.role === "owner")?.name) || "The captain";
  const answered = new Set(responses.map((r) => r.userId));
  const waiting = members.filter((m) => !answered.has(m.id));
  const nights = tripNights(responses, d);
  const mine = responses.find((r) => r.userId === meId);
  const resort: any = d.locked ? byId(d.locked) : null;
  const ts = tripStage(d, members, responses, o.now);
  const g = responses.length ? groupParams(responses, d) : null;
  const ranked = g && !resort ? rankResorts(g, d) : [];
  const top: any = resort ? rankResorts(g || groupParams([], d), d).find((x: any) => x.r.id === resort.id) : ranked[0];

  if (!resort) {
    const decide = responses.length > 0 && waiting.length === 0;
    const where: Field = !responses.length ? { v: "Not picked yet", sub: "Gondola ranks resorts from everyone's answers" } : decide ? { v: "Not picked yet", sub: top ? `${top.r.label} leads, voting is open` : "Voting is open" } : { v: "Not picked yet", sub: top ? `${top.r.label} leads so far` : undefined };
    const best = g?.when?.[0];
    const when: Field = best ? { v: weekLabel(best.from, nights), sub: `${best.count} of ${responses.length} can go` } : windowLabel(d) ? { v: windowLabel(d), sub: "Everyone marks when they're free" } : { v: `${captain} sets the dates` };
    const who: Field = { v: `${members.length} ${members.length === 1 ? "rider" : "riders"}`, sub: `${answered.size} of ${members.length} answered` };
    const cost: Field = top ? { v: `~${eur(top.c.total)}`, sub: "per person, estimate" } : mine ? { v: eur(mine.budget), sub: "your budget" } : { v: "Estimated from your answers" };
    let next: Next;
    if (meId && !mine) next = { text: "Answer the survey, it takes 2 minutes", to: "survey" };
    else if (members.length < 2) next = { text: "Invite the crew", to: "invite" };
    else if (!decide) next = isOwner ? { text: `Waiting on ${list(waiting.map((m) => first(m.name)))}. Nudge them`, to: "invite" } : { text: `Waiting on ${list(waiting.map((m) => first(m.name)))}`, to: "pick" };
    else if (isOwner) next = { text: "Pick from the options and lock one", to: "pick" };
    else if (mine && ((mine.likes || []).length || (mine.dislikes || []).length || mine.veto)) next = { text: `You voted. ${captain} locks the resort next`, to: "pick", done: true };
    else next = { text: "Vote on the options", to: "pick" };
    const later: Field = { v: "After the resort is picked" };
    return { title: o.name, where, when, who, cost, flight: later, stay: later, next, stage: decide ? "decide" : "prefs" };
  }

  const ids = members.map((m) => m.id);
  const cov = coverage((d.bookings || []).filter((b) => !b.removed), ids);
  const flown = members.filter((m) => cov.flight[m.id]?.done);
  const open = stillOpen(d.bookings || [], members, d.notNeeded);
  const days = ts.daysToGo;
  const where: Field = { v: resort.label, sub: resort.countryName };
  const when: Field = d.week ? { v: weekLabel(d.week, nights), sub: ts.stage === "after" ? "Trip's over" : days != null && days > 0 ? `In ${days} day${days === 1 ? "" : "s"}` : "On now" } : { v: "Dates to set" };
  const lockKey = `${d.locked}|${d.week || ""}`;
  const cantGo = responses.filter((r) => r.cantGo === lockKey).map((r) => first(members.find((m) => m.id === r.userId)?.name));
  const who: Field = { v: `${members.length} ${members.length === 1 ? "rider" : "riders"}`, sub: cantGo.length ? `${list(cantGo)} can't make it` : open.length ? `${flown.length} of ${members.length} flights booked` : "Everyone's booked" };
  const pp = perPerson(d, members, meId, top?.c);
  const cost: Field = pp.booked > 0 ? { v: eur(pp.total), sub: `${eur(pp.booked)} booked, the rest estimated` } : { v: `~${eur(pp.total || top?.c.total || 0)}`, sub: "per person, estimate" };
  let next: Next;
  const myFlight = meId ? cov.flight[meId]?.done : true;
  if (ts.stage === "after") next = { text: "Settle the costs", to: "costs" };
  else if (meId && !mine) next = { text: "Make your card: your budget and level, 1 minute", to: "survey" };
  else if (mine?.cantGo === lockKey) next = { text: `You said you can't make it. ${captain} decides what's next`, to: "pick" };
  else if (isOwner && cantGo.length) next = { text: `${list(cantGo)} can't make it. Reopen the decision?`, to: "pick" };
  else if (!myFlight) next = { text: "Book your flight", to: "book" };
  else if (open.length) next = { text: `Book: ${open.slice(0, 2).join(", ")}${open.length > 2 ? ` and ${open.length - 2} more` : ""}`, to: "book" };
  else if (ts.stage === "before" && days != null && days <= 0) next = { text: "Enjoy the trip. Log costs as you go", to: "costs", done: true };
  else next = { text: "All booked. Check the snow", to: "snow", done: true };
  return { title: o.name, where, when, who, cost, flight: flightField(d, meId, ids), stay: stayField(d, members), next, stage: ts.stage === "after" ? "after" : open.length ? "book" : "trip" };
}
