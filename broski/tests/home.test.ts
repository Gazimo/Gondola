import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { findHomeAirport, weekStartLabel } from "@/lib/engine";

describe("home airport from what people type", () => {
  it("reads codes, picked options and plain city names", () => {
    expect(findHomeAirport("lhr")?.code).toBe("LHR");
    expect(findHomeAirport("London (LHR)")?.code).toBe("LHR");
    expect(findHomeAirport("London")?.city).toBe("London");
    expect(findHomeAirport("Tel Aviv")?.code).toBe("TLV");
    expect(findHomeAirport("zzqq")).toBeUndefined();
  });
});

describe("week labels", () => {
  it("names a week by its first day", () => {
    expect(weekStartLabel("2027-02-06")).toBe("Sat 6 Feb");
  });
});

describe("styles", () => {
  it("never defines the same animation name twice", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dupes).toEqual([]);
  });
});

import { tally, withMatch, startCandidates, standouts, rankResorts, groupParams } from "../lib/engine";
describe("resort vote", () => {
  it("drops vetoed resorts and ranks by thumbs-up, then fit", () => {
    const t = tally(["a", "b", "c"], { u1: ["b", "c"], u2: ["c"] }, { u3: "c" }, ["a", "b", "c"]);
    expect(t.map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(t[2].out).toEqual(["u3"]);
    expect(tally(["a", "b"], {}, {}, ["b", "a"]).map((x) => x.id)).toEqual(["b", "a"]);
  });
  it("spreads the match % and starts with five candidates", () => {
    const rows = withMatch(rankResorts(groupParams([], { home: "TLV" }), { home: "TLV" }));
    expect(rows[0].match).toBeGreaterThan(90);
    expect(rows[39].match).toBe(50);
    expect(startCandidates(rows)).toHaveLength(5);
    expect(Object.values(standouts(rows)).flat().length).toBeGreaterThan(3);
  });
});

import { conditions } from "../lib/snow";
describe("snow verdict", () => {
  it("names today's conditions in plain words", () => {
    expect(conditions(1.2, 25, -5).label).toBe("Fresh powder");
    expect(conditions(1.2, 0, 5).label).toBe("Deep base, soft");
    expect(conditions(0.6, 2, -2).label).toBe("Good base");
    expect(conditions(0.1, 0, 0).label).toBe("Little snow");
    expect(conditions(0.6, 0, -2).text).toBe("60 cm on the ground, no new snow in the last 3 days, -2°C now.");
  });
});
