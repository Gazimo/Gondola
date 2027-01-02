import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Ranking from "../components/Ranking";
import { RESORTS } from "../lib/engine";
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
    expect((t.match(/\bLock\b/g) || []).length).toBe(6);
    expect(t).toContain("Show 6 more options");
    expect(t).toContain("Pick another resort");
    expect(t).toContain("Waiting on Sam");
  });
  it("a rider sees the same options without Lock, and can like or dislike", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).not.toContain("Lock it");
    expect(t).toContain("Like"); expect(t).toContain("Dislike"); expect(t).not.toContain("Veto");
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

describe("pick, round 3", () => {
  it("the options come with filters", () => {
    const first = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") }))).match(/Gondola's pick (\d+)% ([^0-9]+?) (France|Switzerland|Austria|Italy)/);
    const top = first ? first[2].trim() : "";
    const resps = DEMO_RESPONSES.map((r: any) => (r.userId === "m2" ? { ...r, likes: [], veto: "" } : r));
    const html = renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2", resps) }));
    expect(html).toContain("Filter the options");
    expect(top.length).toBeGreaterThan(0);
  });
  it("a dislike drops a resort down the list, and taking it back restores the order", () => {
    const order = (resps: any) => [...text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1", resps) }))).matchAll(/(?:Gondola's pick|Option \d+|The crew's favorite) \d+% (.+?) (?:France|Switzerland|Austria|Italy)/g)].map((m) => m[1].trim());
    const none = DEMO_RESPONSES.map((r: any) => ({ ...r, likes: [], dislikes: [], veto: "" }));
    const before = order(none);
    const topId = (RESORTS as any[]).find((r) => r.label === before[0])?.id;
    expect(topId).toBeTruthy();
    const down = order(none.map((r: any) => (r.userId === "m3" ? { ...r, dislikes: [topId] } : r)));
    expect(down[0]).not.toBe(before[0]);
    expect(down).toContain(before[0]);
    expect(order(none)).toEqual(before);
  });
  it("after voting, a rider is told what happens next", () => {
    const resps = DEMO_RESPONSES.map((r: any) => (r.userId === "m2" ? { ...r, likes: ["x"] } : r));
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2", resps) })));
    expect(t).toMatch(/You voted\. \w+ locks the resort next/);
  });
});

describe("dates that don't work for everyone", () => {
  it("says who can't make it, offers a way out, and still lets the captain lock at half", () => {
    const resps = DEMO_RESPONSES.slice(0, 2).map((r: any, i: number) => ({ ...r, avail: { ranges: [i ? ["2027-03-20", "2027-03-28"] : ["2027-02-19", "2027-02-27"]], months: [] } }));
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1", resps), onEditAnswers: () => {} })));
    expect(t).toMatch(/can't make/);
    expect(t).not.toContain("Pick dates more of the crew can make");
  });
});
