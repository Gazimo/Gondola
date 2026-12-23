import { describe, it, expect } from "vitest";
import { skiDays } from "../components/Travel";

describe("ski days", () => {
  it("counts an early landing and a late flight home", () => {
    const d = skiDays(4, "08:00", "21:00", 1);
    expect(d.full).toBe(3);
    expect(d.total).toBeGreaterThan(4);
  });
  it("gives no first day for an evening landing", () => {
    expect(skiDays(4, "19:00", "21:00", 2).first).toBe(0);
  });
});
