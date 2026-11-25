import { describe, test, expect } from "vitest";
import { parseName } from "./validation";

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
