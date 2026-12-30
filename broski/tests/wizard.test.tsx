import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Climb from "../components/Climb";
import { wizardIndex } from "../components/TripSettings";
import { DEMO_TRIP, DEMO_MEMBERS, DEMO_RESPONSES } from "../lib/demo";

const store = (details: any, responses = DEMO_RESPONSES) => ({ trip: { ...DEMO_TRIP, details: { ...DEMO_TRIP.details, ...details } }, members: DEMO_MEMBERS, responses }) as any;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("step-by-step flow", () => {
  it("knows which step the trip has reached", () => {
    expect(wizardIndex(store({ weeks: [], home: "", window: {} }, []))).toBe(1); // no setup step: a new trip starts at the crew
    expect(wizardIndex(store({ home: "" }, []))).toBe(1); // no home airport needed: Tel Aviv by default
    expect(wizardIndex(store({ weeks: ["2027-02-13"], home: "TLV" }, []))).toBe(1);
    expect(wizardIndex(store({ weeks: ["2027-02-13"], home: "TLV" }))).toBe(2);
    expect(wizardIndex(store({ weeks: ["2027-02-13"], home: "TLV", locked: "serfaus-fiss-ladis-at", week: "2027-02-13" }))).toBeGreaterThanOrEqual(3);
  });
  it("draws four stations, marks where you are, and keeps steps not reached closed", () => {
    const html = renderToStaticMarkup(createElement(Climb, { step: 2, reached: 2, open: (i: number) => i <= 2, onGo: () => {} }));
    const t = text(html);
    for (const s of ["Survey", "Pick", "Book", "Ski"]) expect(t).toContain(s);
    expect(t).not.toContain("Setup");
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Step 2 of 4, Pick, you are here");
    expect(html).toContain("Step 3 of 4, Book, not yet");
    expect((html.match(/disabled=""/g) || []).length).toBe(2);
  });
});
