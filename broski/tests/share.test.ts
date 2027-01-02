import { describe, it, expect } from "vitest";
import { shareText } from "../lib/share";
import { DEMO_TRIP, DEMO_RESPONSES } from "../lib/demo";
import { RESORTS } from "../lib/engine";

describe("the WhatsApp invite", () => {
  it("says where, when and about how much, then the link", () => {
    const t = shareText(DEMO_TRIP as any, DEMO_RESPONSES as any, "https://x.test/join/abc");
    expect(t).toMatch(/^Ski trip: /);
    expect(t).toMatch(/Where: .+leads so far/);
    expect(t).toMatch(/When: \d+/);
    expect(t).toMatch(/Cost: about .+ per person/);
    expect(t.trim().endsWith("https://x.test/join/abc")).toBe(true);
  });
  it("names the locked resort once it's locked", () => {
    const t = shareText({ ...DEMO_TRIP, details: { ...DEMO_TRIP.details, locked: (RESORTS as any[])[0].id, week: "2027-02-20" } } as any, DEMO_RESPONSES as any, "u");
    expect(t).toContain(`Where: ${(RESORTS as any[])[0].label}`); expect(t).toMatch(/Join and book your flight/);
  });
  it("works before anyone has answered", () => {
    expect(shareText({ name: "Alps", details: {} } as any, [], "u")).toContain("the crew picks the resort together");
  });
});
