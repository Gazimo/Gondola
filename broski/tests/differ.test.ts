import { describe, it, expect } from "vitest";
import { splits, tradeoffs, voters } from "@/lib/differ";
import { flightField, stayField } from "@/lib/summary";

const R = (userId: string, o: any = {}) => ({ userId, budget: 2000, skill: 2, prio: {}, lodging: ["both"], ...o });
const nameOf = (id: string) => ({ a: "Max", b: "Leo", c: "Sam" } as any)[id];

describe("where the crew differs", () => {
  it("names who is far apart on budget, level and what matters", () => {
    const s = splits([R("a", { budget: 1500, skill: 1, prio: { apres: 5 } }), R("b", { budget: 3000, skill: 4, prio: { apres: 1 } })] as any, nameOf, { when: [] });
    const t = s.map((x) => x.text).join(" | ");
    expect(t).toContain("Budget: Max up to"); expect(t).toContain("Leo up to");
    expect(t).toContain("Level: Max is beginner, Leo is expert");
    expect(t).toMatch(/Après.*matters most to Max, not at all to Leo/);
  });
  it("says nothing when the crew agrees", () => {
    expect(splits([R("a"), R("b")] as any, nameOf, { when: [] })).toEqual([]);
  });
  it("names who can't make the best dates", () => {
    const s = splits([R("a"), R("b")] as any, nameOf, { when: [{ from: "2027-02-20", to: "2027-02-20", nights: 4, who: ["a"], count: 1 }] });
    expect(s.find((x) => x.k === "dates")?.text).toMatch(/^Dates: Leo can't make/);
  });
  it("each option says who gives something up", () => {
    const x = { r: { km: { total: 100, easy: 5, inter: 50, adv: 30, free: 15 } }, c: { total: 2500 }, crit: { apres: 2 }, est: [] };
    const t = tradeoffs(x, [R("a", { budget: 2000 }), R("b", { prio: { apres: 5 } })] as any, nameOf, { who: ["b"] });
    expect(t).toContain("Over Max's budget by €500");
    expect(t).toContain("Max can't make these dates");
    expect(t).toContain("Leo rated après top, but evenings are quiet");
  });
  it("a like, a dislike or an old veto counts as a vote", () => {
    expect([...voters([R("a", { likes: ["x"] }), R("b", { veto: "y" }), R("c"), R("d", { dislikes: ["z"] })] as any)]).toEqual(["a", "b", "d"]);
  });
});

describe("summary card fields", () => {
  const d: any = { locked: "x", home: "TLV", bookings: [
    { id: "f", kind: "flight", title: "Flight", status: "booked", by: "a", for: ["a"], airport: "TRN", takeoff: "2027-02-20T06:10", land: "2027-02-20T09:40" },
    { id: "l", kind: "lodging", title: "Chalet Le Ski", status: "booked", by: "b" }] };
  it("shows my own flight and when I fly", () => {
    const f = flightField(d, "a", ["a", "b"]);
    expect(f.v).toMatch(/^TLV → TRN, .*20.*06:10$/); expect(f.sub).toContain("09:40");
    expect(flightField(d, "b", ["a", "b"]).v).toBe("Not booked yet");
  });
  it("shows where we sleep and who booked it", () => {
    expect(stayField(d, [{ id: "b", name: "Leo" }] as any)).toEqual({ v: "Chalet Le Ski", sub: "Booked by Leo" });
  });
});

describe("pick at a glance", () => {
  it("each trade-off carries an icon and whose it is", async () => {
    const { gives } = await import("@/lib/differ");
    const x = { r: { km: { total: 100, easy: 5, inter: 50, adv: 30, free: 15 } }, c: { total: 2500 }, crit: {}, est: [] };
    expect(gives(x, [R("a", { budget: 2000 })] as any, nameOf)).toEqual([{ icon: "wallet", who: "Max", text: "Over Max's budget by €500" }]);
  });
  it("each difference has a short line with an icon", () => {
    const s = splits([R("a", { budget: 1500 }), R("b", { budget: 3000 })] as any, nameOf, { when: [] });
    expect(s[0].icon).toBe("wallet"); expect(s[0].short).toMatch(/^Max .* ↔ Leo /);
  });
});

describe("joining a trip that's already locked", () => {
  it("a rider who hasn't answered is sent to make their card first", async () => {
    const { summarize } = await import("@/lib/summary");
    const s = summarize({ name: "War", d: { locked: "les-deux-alpes-fr", week: "2027-03-06", nights: 5 } as any,
      members: [{ id: "a", name: "Omri", role: "owner" }, { id: "b", name: "Hila", role: "member" }] as any,
      responses: [R("a")] as any, meId: "b", now: new Date("2027-01-02T12:00:00Z") });
    expect(s.next.to).toBe("survey");
    expect(s.stage).toBe("book");
  });
});

describe("not tied to one country", () => {
  it("prices default to dollars, with no guess for Israel", async () => {
    const { guessCurrency, CURRENCIES } = await import("@/lib/currency");
    expect(CURRENCIES[0]).toBe("USD");
    expect(["USD", "EUR", "GBP", "CHF"]).toContain(guessCurrency());
  });
  it("the default home airport is London, not Tel Aviv", async () => {
    const { DEFAULT_HOME } = await import("@/lib/home");
    expect(DEFAULT_HOME).toBe("LHR");
  });
});
