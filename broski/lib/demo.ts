import type { Trip, Member, Response, Expense } from "./types";

// A fictional crew so anyone can try Gondola without signing in. Nothing here is real.
export const DEMO_TRIP: Trip = {
  id: "demo",
  name: "Alps 2027 · Demo crew",
  details: {
    locked: "stanton",
    history: { stanton: ["Mar 2025"], solden: ["Feb 2024"] },
    bookings: [
      { id: "b1", kind: "flight", title: "TLV → Zurich", when: "Sun 05:20 → 08:40 · back Thu 22:45", price: 610, cur: "USD", status: "booked", notes: "Each rider books their own seat." },
      { id: "b2", kind: "car", title: "Estate 4x4, Zurich Airport", when: "Sun 09:00 → Thu 21:00", price: 368, cur: "EUR", status: "booked", notes: "Winter tyres included." },
      { id: "b3", kind: "lodging", title: "2-bedroom apartment near the Gampen lift", place: "St Anton", when: "4 nights", price: 2607, cur: "USD", status: "booked", notes: "Sauna, ski room, 5 min to the lift. Free cancellation until 5 Feb." },
      { id: "b4", kind: "lodging", title: "Design hotel suite with breakfast", place: "Sölden", when: "4 nights", price: 2940, cur: "EUR", status: "hold", notes: "Backup. Cancel by 5 Feb." },
    ],
  },
};

const prio = (o: Record<string, number>) => ({ price: 3, size: 3, snow: 3, apres: 3, offpiste: 3, travel: 3, liftdist: 3, spa: 3, scenery: 3, groomed: 3, ...o });

export const DEMO_MEMBERS: Member[] = [
  { id: "m1", name: "Max", role: "owner", card: { pos: "Off-Piste Shredder", meta: "1.92 m · Snowboard · Advanced", badges: ["Booked Everything", "Human GPS"], r: { level: 85, apres: 90, sleep: 86, cook: 84, drive: 90, fun: 88, funny: 82, nav: 90, rely: 92 } } },
  { id: "m2", name: "Leo", role: "member", card: { pos: "Après Captain", meta: "1.88 m · Skier · Advanced", badges: ["Party Starter", "14-Hour Naps"], r: { level: 84, apres: 97, sleep: 66, cook: 80, drive: 72, fun: 99, funny: 90, nav: 70, rely: 62 } } },
  { id: "m3", name: "Sam", role: "member", card: { pos: "Head Chef", meta: "1.80 m · Snowboard · Intermediate", badges: ["Michelin Chef", "Plot-Twist Magnet"], r: { level: 76, apres: 86, sleep: 78, cook: 95, drive: 66, fun: 95, funny: 93, nav: 68, rely: 80 } } },
];

export const DEMO_RESPONSES: Response[] = [
  { userId: "m1", name: "Max", budget: 2800, skill: 3, ride: "board", offday: "no", prio: prio({ apres: 5, offpiste: 5, liftdist: 5, snow: 5, size: 5, spa: 4 }), weeks: ["w1", "w2"], nights: 4, lodging: "both", novelty: "new", vetoes: [] },
  { userId: "m2", name: "Leo", budget: 4000, skill: 3, ride: "ski", offday: "no", prio: prio({ apres: 5, size: 5, snow: 5, spa: 5, offpiste: 2 }), weeks: ["w1", "w2", "w3"], nights: 5, lodging: "both", novelty: "any", vetoes: [] },
  { userId: "m3", name: "Sam", budget: 2400, skill: 2, ride: "board", offday: "yes", prio: prio({ apres: 5, spa: 5, scenery: 5, travel: 5, groomed: 4, price: 4 }), weeks: ["w1"], nights: 4, lodging: "both", novelty: "any", vetoes: ["zillertal"] },
];

export const DEMO_EXPENSES: Expense[] = [
  { id: "e1", what: "Car rental", amount: 367.57, cur: "EUR", paidBy: "m1", split: ["m1", "m2", "m3"], createdAt: "2026-10-24T18:50:00Z" },
  { id: "e2", what: "Apartment deposit", amount: 800, cur: "USD", paidBy: "m2", split: ["m1", "m2", "m3"], createdAt: "2026-10-25T10:00:00Z" },
];
