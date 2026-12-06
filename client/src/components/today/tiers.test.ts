import { describe, expect, it } from "vitest";
import { TIERS, tierFor } from "./tiers";

describe("tierFor", () => {
  it("has no tier before the first day", () => {
    expect(tierFor(0)).toBe(-1);
  });

  it("switches tier exactly on each threshold", () => {
    TIERS.forEach((t, i) => {
      expect(tierFor(t.min)).toBe(i);
      expect(tierFor(t.min - 1)).toBe(i - 1);
    });
  });

  it("stays on the top tier past a year", () => {
    expect(tierFor(1000)).toBe(TIERS.length - 1);
  });
});
