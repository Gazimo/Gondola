import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Ranking from "../components/Ranking";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES } from "../lib/demo";

const store = (details: any, meId = "m1", responses = DEMO_RESPONSES) => ({
  live: false, loaded: true, trip: { ...DEMO_TRIP, details: { ...DEMO_TRIP.details, ...details } }, members: DEMO_MEMBERS, responses,
  expenses: [], meId, peers: [], saveAnswers: async () => {}, addExpense: async () => {}, deleteExpense: async () => {}, updateDetails: async () => {}, updateCard: async () => {},
}) as any;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("the decision: options for everyone", () => {
  it("the captain sees six options with who can go, the estimate and a Lock on each", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1", DEMO_RESPONSES.slice(0, 2)) })));
    expect(t).toContain("Gondola's pick");
    expect(t).toMatch(/\d+ of \d+ can go/);
    expect(t).toContain("per person, estimate");
    expect((t.match(/Lock it/g) || []).length).toBe(6);
    expect(t).toContain("Show 6 more options");
    expect(t).toContain("Pick another resort");
    expect(t).toContain("Waiting on Sam");
  });
  it("a rider sees the same options without Lock, and can like or veto", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).not.toContain("Lock it");
    expect(t).toContain("Like"); expect(t).toContain("Veto");
    expect(t).toMatch(/Over Sam's budget|No one gives anything up|Fits everyone's budget and level/);
  });
  it("dates that fewer than a majority can make can't be locked", () => {
    const apart: any = { m2: [["2027-03-06", "2027-03-13"]], m3: [["2027-03-20", "2027-03-27"]] };
    const solo = DEMO_RESPONSES.map((r) => (apart[r.userId] ? { ...r, avail: { ranges: apart[r.userId], months: [] } } : r)) as any;
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1", solo) })));
    expect(t).toMatch(/Only 1 of 3 can go on these dates/);
  });
  it("after the lock it's a short summary; the captain can change or reopen, a rider can say they can't make it", () => {
    const lock = { locked: "serfaus-fiss-ladis-at", week: DEMO_RESPONSES[0].avail.ranges[0][0] };
    const cap = text(renderToStaticMarkup(createElement(Ranking, { store: store(lock) })));
    expect(cap).toContain("Change the resort or week"); expect(cap).toContain("Reopen the vote");
    const rider = text(renderToStaticMarkup(createElement(Ranking, { store: store(lock, "m2") })));
    expect(rider).toContain("I can't make it");
    const key = `${lock.locked}|${lock.week}`;
    const saidNo = DEMO_RESPONSES.map((r) => (r.userId === "m3" ? { ...r, cantGo: key } : r)) as any;
    expect(text(renderToStaticMarkup(createElement(Ranking, { store: store(lock, "m1", saidNo) })))).toContain("Sam can't make it");
  });
});
