import { describe, expect, test } from "vitest";
import { toStudyUrl } from "./studyUrl";

describe("toStudyUrl", () => {
  test("keeps http and https links, query and hash included", () => {
    expect(toStudyUrl("https://example.com/a?b=1#c")).toBe("https://example.com/a?b=1#c");
    expect(toStudyUrl("http://example.com/")).toBe("http://example.com/");
  });

  test("adds https to a link typed without it", () => {
    expect(toStudyUrl("  drive.google.com/file/1 ")).toBe("https://drive.google.com/file/1");
  });

  test.each([
    "javascript:alert(1)",
    " JaVaScRiPt:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,x",
    "file:///C:/notes.pdf",
    "C:\\notes.pdf",
    "https://user:pass@example.com",
    "just words",
    "notes",
    `https://example.com/${"a".repeat(2048)}`,
  ])("rejects %s", (value) => {
    expect(toStudyUrl(value)).toBeNull();
  });

  test("has no link for empty or missing values", () => {
    expect(toStudyUrl("  ")).toBeNull();
    expect(toStudyUrl(null)).toBeNull();
    expect(toStudyUrl(undefined)).toBeNull(); // an older api
  });
});
