import { describe, expect, it } from "vitest";
import { minutesProblem, prefillMinutes } from "./adjust";
import { formatDuration } from "./dates";

describe("prefillMinutes", () => {
  it("shows the same minutes as the saved card", () => {
    for (const seconds of [20, 89, 90, 3120, 3160, 3179]) {
      expect(`${prefillMinutes(seconds)}m`).toBe(formatDuration(seconds));
    }
  });

  it("never lets a changed time be longer than the session", () => {
    for (let seconds = 60; seconds < 600; seconds++) {
      expect((prefillMinutes(seconds) - 1) * 60).toBeLessThan(seconds);
    }
  });
});

describe("minutesProblem", () => {
  it("accepts whole minutes from 1 to the prefilled time", () => {
    for (const typed of ["1", "40", "52", " 40 ", "040"]) expect(minutesProblem(typed, 52)).toBe("");
  });

  it("explains what to type otherwise", () => {
    for (const typed of ["", " ", "0", "53", "-5", "1.5", "1e1", "0x10", "abc"]) {
      expect(minutesProblem(typed, 52)).toBe("Enter whole minutes, from 1 to 52.");
    }
  });
});
