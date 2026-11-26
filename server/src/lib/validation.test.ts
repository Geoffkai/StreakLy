import { describe, test, expect } from "vitest";
import { parseName, parseHours } from "./validation";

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
  });
});
