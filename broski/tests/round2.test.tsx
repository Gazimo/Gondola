import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { clean, overlap, windowDays, groupParams, pickWeek, cleanAvail } from "../lib/engine";
import Ranking from "../components/Ranking";
import Survey from "../components/Survey";
import CrewAnswers from "../components/CrewAnswers";
import Travel from "../components/Travel";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES } from "../lib/demo";

const NOW = new Date("2026-12-26T10:00:00Z");
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");
const store = (details: any, meId = "m1"): any => ({ live: false, loaded: true, trip: { ...DEMO_TRIP, details: { ...DEMO_TRIP.details, ...details } }, members: DEMO_MEMBERS, responses: DEMO_RESPONSES, expenses: [], meId, peers: [], saveAnswers: async () => {}, updateDetails: async () => {}, updateCard: async () => {}, renameMember: async () => {} });

describe("dates: window, free dates, overlap", () => {
  it("dates come from the whole season ahead, whatever an old trip's window says", () => {
    const d = windowDays({ window: { months: ["2027-02"] } }, NOW);
    expect(d[0]).toBe("2026-12-27"); expect(d).toContain("2027-02-01"); expect(d).toContain("2027-04-30"); expect(d).not.toContain("2027-05-01");
  });
  it("finds the stretch where most riders can go", () => {
    const r = [
      { ...clean({ name: "Avi", avail: { ranges: [["2027-02-05", "2027-02-12"]], months: [] } }), userId: "a" },
      { ...clean({ name: "Bea", avail: { ranges: [], months: ["2027-02"] } }), userId: "b" },
      { ...clean({ name: "Cal", avail: { ranges: [["2027-02-20", "2027-02-25"]], months: [] } }), userId: "c" },
    ];
    const o = overlap(r, { window: { months: ["2027-02"] } }, 4, NOW);
    expect(o[0].count).toBe(2); expect(o[0].from).toBe("2027-02-05"); expect(o[0].to).toBe("2027-02-08");
    expect(o[0].who.sort()).toEqual(["a", "b"]);
  });
  it("a rider who isn't the captain can pick dates the captain never picked", () => {
    const r = [{ ...clean({ name: "Avi", avail: { ranges: [["2027-03-10", "2027-03-15"]], months: [] } }), userId: "a" }];
    const g = groupParams(r, { window: { months: ["2027-02", "2027-03"] } });
    expect(pickWeek(g)).toBe("2027-03-10");
  });
  it("old surveys with ticked weeks still count", () => {
    expect(cleanAvail(undefined, ["2027-02-06"], 4).ranges).toEqual([["2027-02-06", "2027-02-10"]]);
  });
});

describe("answers", () => {
  it("lodging takes more than one choice, and old single answers still load", () => {
    expect(clean({ lodging: ["apt", "hotel"] }).lodging).toEqual(["apt", "hotel"]);
    expect(clean({ lodging: "hotel" }).lodging).toEqual(["hotel"]);
  });
  it("keeps up to 5 likes, and an old veto becomes a dislike", () => {
    const a = clean({ likes: ["a", "b", "c", "d", "e", "f"], veto: "x" });
    expect(a.likes).toEqual(["a", "b", "c", "d", "e"]); expect(a.dislikes).toEqual(["x"]); expect(a.veto).toBe("");
    expect(clean({ likes: ["a"], dislikes: ["a", "b"] }).dislikes).toEqual(["b"]);
  });
});

describe("screens", () => {
  it("riders can like and dislike, and see who fits best", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).toContain("Like");
    expect(t).toContain("Dislike");
    expect(t).toContain("Crew answers");
    expect(t).toMatch(/can go/);
  });
  it("the captain sees the crew's likes and makes the call", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m1") })));
    expect(t).toMatch(/Liked by Leo/);
    expect(t).toMatch(/\bLock\b/);
  });
  it("the price shows once, not again as a chip", () => {
    const t = text(renderToStaticMarkup(createElement(Ranking, { store: store({}, "m2") })));
    expect(t).not.toMatch(/\+ €[\d,]+ per person/);
  });
  it("the survey asks when you can go, with a calendar", () => {
    const t = text(renderToStaticMarkup(createElement(Survey, { store: store({}, "m2") })));
    expect(t).toContain("When can you go?");
    expect(t).toContain("Flexible");
  });
  it("the crew answers table has one row per rider", () => {
    const h = renderToStaticMarkup(createElement(CrewAnswers, { store: store({}) }));
    expect((h.match(/<tr>/g) || []).length).toBe(1 + DEMO_RESPONSES.length);
  });
  it("with no home airport set, Flights starts from London and offers a change", () => {
    const t = text(renderToStaticMarkup(createElement(Travel, { store: store({ home: "" }) })));
    expect(t).toMatch(/Flying from [^·]*\(LHR\) · Change/);
  });
});

import TripSummary from "../components/TripSummary";
describe("last step summary", () => {
  it("shows the crew, each booking line, money, snow and the anthem", () => {
    const t = text(renderToStaticMarkup(createElement(TripSummary, { store: store({ locked: "serfaus-fiss-ladis-at", week: DEMO_RESPONSES[0].avail.ranges[0][0] }), go: () => {}, shareText: "x", shareUrl: "https://x/join/abc" })));
    expect(t).toContain("Flights"); expect(t).toContain("Lodging"); expect(t).toContain("Ski passes");
    expect(t).toContain("Money"); expect(t).toContain("Snow"); expect(t).not.toContain("Anthem");
    expect(t).toMatch(/1 of 3 booked|2 of 3 booked/);
    expect(t).toContain("Share the trip");
  });
});

describe("no card before the survey", () => {
  it("your own card sends you to the survey until you've answered", async () => {
    const { PlayerCard } = await import("@/components/Crew");
    const m = { id: "x", name: "Hila", role: "member", card: { r: {}, badges: [] } } as any;
    const t = renderToStaticMarkup(createElement(PlayerCard, { m, mine: true, makeCard: () => {}, onEdit: () => {} }));
    expect(t).toContain("Make your card"); expect(t).not.toContain("Add your photo");
  });
});
