import { describe, test, expect, afterEach, vi } from "vitest";
import {
  parseName,
  parseHours,
  parseLocalDate,
  parseTimeStamp,
  isCurrentDay,
} from "./validation";

describe("parseName", () => {
  //trims because "Math" and " Math " must count as the same subject name
  test("trims spaces around a name", () => {
    expect(parseName(" Math ")).toBe("Math");
  });

  test("rejects a name of only spaces", () => {
    expect(parseName("     ")).toBeNull();
  });

  test("rejects a missing name", () => {
    expect(parseName(undefined)).toBeNull();
  });

  test("rejects a name that isn't a string", () => {
    expect(parseName(42)).toBeNull();
  });
});

describe("parseHours", () => {
  test("accepts a positive number", () => {
    expect(parseHours(2.5)).toBe(2.5);
  });

  test("rejects zero", () => {
    expect(parseHours(0)).toBeNull();
  });

  test("rejects a negative number", () => {
    expect(parseHours(-1)).toBeNull();
  });

  test("rejects a number sent as a string", () => {
    expect(parseHours("3")).toBeNull();
  });

  test("rejects more hours than the column can hold", () => {
    expect(parseHours(1000)).toBeNull();
  });

  test("accepts the most hours the column can hold", () => {
    expect(parseHours(999.99)).toBe(999.99);
    // rounded the way numeric(5,2) stores it
    expect(parseHours(0.001)).toBeNull();
    expect(parseHours(999.996)).toBeNull();
  });
});

describe("parseLocalDate", () => {
  test("accepts a real day", () => {
    expect(parseLocalDate("2026-11-26")).toBe("2026-11-26");
  });

  test("rejects the wrong format", () => {
    expect(parseLocalDate("hello")).toBeNull();
  });

  test("rejects a month that doesn't exist", () => {
    expect(parseLocalDate("2026-13-18")).toBeNull();
  });

  test("rejects a day that doesn't exist in that month", () => {
    expect(parseLocalDate("2026-02-30")).toBeNull();
  });

  test("rejects year 0000, which Postgres can't store", () => {
    expect(parseLocalDate("0000-01-01")).toBeNull();
  });
});

describe("parseTimeStamp", () => {
  test("accepts an ISO timestamp", () => {
    //toEqual, not toBe: two Date objects are never the same object (cheat sheet 5)
    expect(parseTimeStamp("2026-11-26T01:00:00.000Z")).toEqual(
      new Date("2026-11-26T01:00:00.000Z"),
    );
  });

  test("rejects text that isn't a date", () => {
    expect(parseTimeStamp("2026-11-32T01:00:00.000Z")).toBeNull();
  });
});

describe("isCurrentDay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("accepts the server's utc date and one day either side", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00.000Z"));

    expect(isCurrentDay("2026-12-03")).toBe(true);
    expect(isCurrentDay("2026-12-02")).toBe(true);
    expect(isCurrentDay("2026-12-04")).toBe(true);
  });

  test("rejects a day two or more days away", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00.000Z"));

    expect(isCurrentDay("2026-12-01")).toBe(false);
    expect(isCurrentDay("2026-12-05")).toBe(false);
    expect(isCurrentDay("2021-04-11")).toBe(false);
  });
});
