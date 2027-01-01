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

describe("captain picks the resort", () => {
  it("the captain gets one pick, resort and week, with one Lock and the rest behind Other", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1", DEMO_RESPONSES.slice(0, 2)) })));
    expect(t).toContain("Gondola's pick");
    expect(t).toMatch(/\d+ of \d+ can go/);
    expect(t).toContain("per person, estimate");
    expect((t.match(/Lock it/g) || []).length).toBe(1);
    expect(t).not.toContain("Lock this resort");
    expect(t).toContain("Other resorts");
    expect(t).toContain("No survey yet from Sam");
  });
  it("a rider sees the same pick without a Lock button, and can vote", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).toContain("Max locks the trip");
    expect(t).not.toContain("Lock it");
    expect(t).toMatch(/Over Sam's budget|Fits everyone's budget and level/);
  });
  it("after the lock the tab is a short summary, with the ranking behind a button", () => {
    const html = renderToStaticMarkup(createElement(Ranking, { store: store({ locked: "serfaus-fiss-ladis-at", week: DEMO_RESPONSES[0].avail.ranges[0][0] }) }));
    const t = text(html);
    expect(t).toContain("Locked in");
    expect(t).toContain("Next: mark what you book in Booked");
    expect(t).toContain("Change the resort or week");
    expect(t).not.toContain("Lock this resort");
  });
});
