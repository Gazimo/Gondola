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
