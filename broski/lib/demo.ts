import type { Trip, Member, Response, Expense } from "./types";
import { seasonSaturdays } from "./engine";

// A fictional crew so anyone can try Gondola without signing in. Nothing here is real.
// Four Saturday starts mid-season, the same days the captain can tick in Trip setup.
const SAT = seasonSaturdays(new Date(), 16);
const W = SAT.length >= 10 ? SAT.slice(6, 10) : SAT.slice(-4);

export const DEMO_TRIP: Trip = {
  id: "demo",
  name: "Alps trip · Demo crew",
  details: {
    stage: "survey",
    home: "TLV",
    weeks: W,
    history: {},
    bookings: [
      { id: "b1", kind: "flight", title: "TLV → Innsbruck, Sat 06:10", when: "Out Sat · back Wed", price: 420, cur: "EUR", status: "booked", by: "m1", for: ["m1"], ref: "K7Q2PX" },
      { id: "b2", kind: "flight", title: "TLV → Innsbruck, Sat 06:10", when: "Out Sat · back Wed", price: 455, cur: "EUR", status: "booked", by: "m2", for: ["m2"], ref: "K7Q9LM" },
      { id: "b3", kind: "car", title: "Estate 4x4 at the airport", when: "Sat → Wed", price: 390, cur: "EUR", status: "booked", by: "m1", ref: "EC-55120", notes: "Winter tyres included." },
      { id: "b4", kind: "lodging", title: "3-bedroom apartment near the lift", when: "4 nights", price: 1240, cur: "EUR", status: "hold", by: "m2", notes: "Free cancellation until Feb 1." },
    ],
  },
};

const prio = (o: Record<string, number>) => ({ price: 3, size: 3, snow: 3, apres: 3, offpiste: 3, travel: 3, groomed: 3, ...o });

export const DEMO_MEMBERS: Member[] = [
  { id: "m1", name: "Max", role: "owner", card: { pos: "Off-Piste Shredder", meta: "Snowboard · Advanced", badges: ["Booked Everything", "Human GPS"], r: { level: 85, apres: 88, sleep: 84, cook: 80, drive: 88, fun: 87, funny: 82, nav: 88, rely: 90 } } },
  { id: "m2", name: "Leo", role: "member", card: { pos: "Après Captain", meta: "Skier · Advanced", badges: ["Party Starter", "Late Riser"], r: { level: 84, apres: 95, sleep: 70, cook: 80, drive: 74, fun: 95, funny: 88, nav: 72, rely: 74 } } },
  { id: "m3", name: "Sam", role: "member", card: { pos: "Head Chef", meta: "Snowboard · Intermediate", badges: ["Chalet Chef", "Plot-Twist Magnet"], r: { level: 76, apres: 85, sleep: 78, cook: 94, drive: 70, fun: 92, funny: 92, nav: 70, rely: 80 } } },
];

export const DEMO_RESPONSES: Response[] = [
  { userId: "m1", name: "Max", budget: 2800, skill: 3, ride: "board", gear: "own", prio: prio({ apres: 5, offpiste: 5, snow: 5, size: 5 }), weeks: [W[0], W[1]], nights: 4, lodging: "both", novelty: "new" },
  { userId: "m2", name: "Leo", budget: 4000, skill: 3, ride: "ski", gear: "rent", prio: prio({ apres: 5, size: 5, snow: 5, offpiste: 2 }), weeks: [W[0], W[1], W[2]], nights: 5, lodging: "both", novelty: "any" },
  { userId: "m3", name: "Sam", budget: 2400, skill: 2, ride: "board", gear: "rent", prio: prio({ apres: 5, travel: 5, groomed: 4, price: 4 }), weeks: [W[0]], nights: 4, lodging: "both", novelty: "any" },
];

export const DEMO_EXPENSES: Expense[] = [
  { id: "e1", what: "Fuel on the way up", amount: 74, cur: "EUR", paidBy: "m3", split: ["m1", "m2", "m3"], createdAt: "2026-10-24T18:50:00Z", kind: "expense" },
  { id: "e2", what: "Supermarket run", amount: 96, cur: "EUR", paidBy: "m2", split: ["m1", "m2", "m3"], createdAt: "2026-10-25T10:00:00Z", kind: "expense" },
];
