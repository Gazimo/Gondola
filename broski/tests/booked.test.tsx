import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Bookings from "../components/Bookings";
import Costs from "../components/Costs";
import { bookingExpenses, stillOpen, coverage } from "../lib/booked";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES, DEMO_EXPENSES } from "../lib/demo";

const store = (bookings = DEMO_TRIP.details.bookings, expenses: any[] = DEMO_EXPENSES, extra: any = {}) => ({
  live: false, loaded: true, trip: { ...DEMO_TRIP, details: { ...DEMO_TRIP.details, bookings, ...extra } }, members: DEMO_MEMBERS, responses: DEMO_RESPONSES,
  expenses, meId: "m3", peers: [], saveAnswers: async () => {}, addExpense: async () => {}, deleteExpense: async () => {}, updateDetails: async () => {}, updateCard: async () => {},
}) as any;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const ids = DEMO_MEMBERS.map((m) => m.id);

describe("what we booked", () => {
  it("knows who still needs what", () => {
    const b = DEMO_TRIP.details.bookings!;
    const cov = coverage(b, ids);
    expect(cov.flight.m1?.done).toBe(true);
    expect(cov.flight.m3).toBeUndefined();
    expect(cov.car.m3?.done).toBe(true); // a crew booking covers everyone
    expect(cov.lodging.m1?.done).toBe(false); // on hold is not booked
    expect(stillOpen(b, DEMO_MEMBERS)).toEqual(["Sam's flight", "Lodging", "Ski passes for everyone"]);
  });
  it("only booked items with a price and a payer reach the cost split", () => {
    const x = bookingExpenses(DEMO_TRIP.details.bookings!, ids);
    expect(x.map((e) => e.id)).toEqual(["bk:b1", "bk:b2", "bk:b3"]);
    expect(x.find((e) => e.id === "bk:b1")!.split).toEqual(["m1"]);
    expect(x.find((e) => e.id === "bk:b3")!.split).toEqual(ids);
    expect(bookingExpenses([{ id: "z", kind: "car", title: "x", status: "booked", price: 10, removed: true, by: "m1" }], ids)).toEqual([]);
  });
  it("renders the checklist and the open items", () => {
    const t = text(renderToStaticMarkup(createElement(Bookings, { store: store(undefined, undefined, { locked: "serfaus-fiss-ladis-at", week: "2027-02-20" }) })));
    expect(t).toContain("Your share");
    expect(t).toContain("Your flight"); expect(t).toContain("I booked a flight somewhere else");
    expect(t).toContain("Who flies when"); expect(t).toMatch(/Sam \(you\) Not yet/);
    expect(t).toContain("We booked a place");
    expect(t).toContain("Ski passes Not bought yet");
    const locked = text(renderToStaticMarkup(createElement(Bookings, { store: store() })));
    expect(locked).toContain("Booking opens once the captain locks");
  });
  it("costs include booked items once, marked as coming from bookings", () => {
    const t = text(renderToStaticMarkup(createElement(Costs, { store: store() })));
    expect(t).toContain("from What we booked");
    expect(t).toContain("Estate 4x4 at the airport");
    // car 390 + flights 420 + 455 + fuel 74 + groceries 96
    expect(t).toContain("Total spent €1,435.00");
  });
});
