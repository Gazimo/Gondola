import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Ranking from "../components/Ranking";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES } from "../lib/demo";
import { rankResorts, groupParams, startCandidates, withMatch } from "../lib/engine";

const store = (details: any, meId = "m1") => ({
  live: false, loaded: true, trip: { ...DEMO_TRIP, details: { ...DEMO_TRIP.details, ...details } }, members: DEMO_MEMBERS, responses: DEMO_RESPONSES,
  expenses: [], meId, peers: [], saveAnswers: async () => {}, addExpense: async () => {}, deleteExpense: async () => {}, updateDetails: async () => {}, updateCard: async () => {},
}) as any;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("resort vote screens", () => {
  const rows = withMatch(rankResorts(groupParams(DEMO_RESPONSES, DEMO_TRIP.details), DEMO_TRIP.details));
  const five = startCandidates(rows);
  it("the organizer picks from a ranked list with five ticked", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}) })));
    expect(t).toContain("Pick the resorts to vote on");
    expect(t).toContain("5 of 3–6 picked");
    expect((t.match(/✓ In the vote/g) || []).length).toBe(5);
    expect(t).toMatch(/\d+% match/);
    expect(t).toContain("★");
    expect(t).toContain("Start the vote");
  });
  it("a rider can suggest instead", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).toContain("Suggest for the vote");
    expect(t).not.toContain("Start the vote");
  });
  it("the vote shows thumbs-up, vetoes and the leader", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({ stage: "shortlist", shortlist: five, votes: { m2: [five[2]], m3: [five[2], five[1]] }, vetoes: { m1: five[0] } }) })));
    expect(t).toContain("Vote on the resort");
    expect(t).toContain("Leading");
    expect(t).toContain("👍 2 · Leo, Sam");
    expect(t).toContain("Vetoed by you");
    expect(t).toContain("Everyone has voted");
    expect(t.indexOf(rows.find((x: any) => x.r.id === five[2]).r.label)).toBeLessThan(t.indexOf(rows.find((x: any) => x.r.id === five[1]).r.label));
  });
});
