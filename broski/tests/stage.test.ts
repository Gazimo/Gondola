import { describe, it, expect } from "vitest";
import { tripStage, tabsFor, tripNights } from "../lib/stage";
import { DEMO_MEMBERS } from "../lib/demo";

const r = (n: number) => ({ nights: n });
const now = new Date("2027-01-20T12:00:00Z");

describe("trip stages", () => {
  it("plans until the captain locks a resort", () => {
    expect(tripStage({}, DEMO_MEMBERS, [], now).stage).toBe("plan");
    expect(tabsFor("plan").slice(0, 4)).toEqual(["survey", "rank", "resorts", "crew"]);
  });
  it("books after the lock, with bookings first", () => {
    const s = tripStage({ locked: "x", week: "2027-02-27" }, DEMO_MEMBERS, [r(4)], now);
    expect(s.stage).toBe("book");
    expect(s.daysToGo).toBe(38);
    expect(tabsFor("book")[0]).toBe("bookings");
  });
  it("stays on booking however close the dates are, until everything is booked or the trip starts", () => {
    expect(tripStage({ locked: "x", week: "2027-01-30" }, DEMO_MEMBERS, [r(4)], now).stage).toBe("book");
    expect(tripStage({ locked: "x", week: now.toISOString().slice(0, 10) }, DEMO_MEMBERS, [r(4)], now).stage).toBe("before");
    const all = ["flight", "lodging", "car", "pass"].map((k, i) => ({ id: "b" + i, kind: k as any, title: k, status: "booked" as const }));
    expect(tripStage({ locked: "x", week: "2027-03-27", bookings: all }, DEMO_MEMBERS, [r(4)], now).stage).toBe("before");
  });
  it("is after once the trip has ended, with costs first", () => {
    expect(tripStage({ locked: "x", week: "2027-01-09" }, DEMO_MEMBERS, [r(5)], now).stage).toBe("after");
    expect(tabsFor("after")[0]).toBe("costs");
  });
  it("takes the middle trip length from the crew", () => {
    expect(tripNights([r(3), r(6), r(4)])).toBe(4);
    expect(tripNights([])).toBe(4);
  });
});
