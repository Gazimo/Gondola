import { describe, it, expect } from "vitest";
import { fareFor, setLiveFares, seasonSaturdays, weekLabel, passPrice, rankResorts, groupParams, makeShortlist, RESORTS, homeAirport, clean } from "../lib/engine";

const answer = (over: any = {}) => clean({ name: "Test rider", budget: 2500, skill: 3, ride: "ski", gear: "rent", prio: {}, weeks: [], nights: 4, lodging: "both", novelty: "any", ...over });

describe("fares", () => {
  it("estimates the same way from any home airport", () => {
    const a = fareFor("TLV", "INN")!, b = fareFor("LHR", "INN")!;
    expect(a.est).toBe(true); expect(b.est).toBe(true);
    expect(a.amount).toBeGreaterThan(b.amount); // Tel Aviv is further than London
  });
  it("is free from a home next to the gateway", () => {
    expect(fareFor("ZRH", "ZRH")?.near).toBe(true);
  });
  it("uses a real fare once one is loaded", () => {
    setLiveFares("CDG", { GVA: { price: 123.4, link: "https://example.test" } });
    expect(fareFor("CDG", "GVA")).toMatchObject({ amount: 123, est: false, live: true });
  });
  it("knows the airports worldwide", () => {
    expect(homeAirport("TLV")?.city).toBeTruthy();
  });
});

describe("weeks", () => {
  it("offers Saturdays only, in season", () => {
    const sats = seasonSaturdays(new Date("2026-12-22T12:00:00Z"));
    expect(sats.length).toBeGreaterThan(5);
    for (const d of sats) {
      expect(new Date(d + "T12:00:00Z").getUTCDay()).toBe(6);
      expect([12, 1, 2, 3, 4]).toContain(+d.slice(5, 7));
    }
  });
  it("labels a week", () => {
    expect(weekLabel("2027-02-13", 4)).toMatch(/13 Feb/);
  });
});

describe("ranking", () => {
  it("ranks every resort with a score from 0 to 100", () => {
    const g = groupParams([answer()], { home: "TLV" });
    const rows = rankResorts(g, { home: "TLV" });
    expect(rows.length).toBe(RESORTS.length);
    for (const x of rows) { expect(x.score).toBeGreaterThanOrEqual(0); expect(x.score).toBeLessThanOrEqual(100); }
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].score).toBeGreaterThanOrEqual(rows[i].score);
  });
  it("moves big resorts up for a crew that wants size", () => {
    const pos = (prio: any) => { const g = groupParams([answer({ prio })], { home: "TLV" }); return rankResorts(g, { home: "TLV" }).findIndex((x: any) => x.r.km.total > 250); };
    expect(pos({ size: 5, price: 1 })).toBeLessThanOrEqual(pos({ size: 1, price: 5 }));
  });
  it("makes a shortlist of distinct resorts", () => {
    const g = groupParams([answer(), answer({ ride: "board", skill: 2 })], { home: "TLV" });
    const s = makeShortlist(g, { home: "TLV" });
    expect(new Set(s).size).toBe(s.length);
    expect(s.length).toBeGreaterThan(3);
  });
  it("uses a published pass price where there is one", () => {
    const arl = RESORTS.find((r: any) => /arlberg/.test(r.id));
    if (arl) expect(passPrice(arl, 4).src).toMatch(/^https:/);
  });
});
