import { describe, test, expect, afterEach, vi } from "vitest";
import {
  parseName,
  parseHours,
  parseLocalDate,
  parseTimeStamp,
  isCurrentDay,
  parseImportSubjects,
  parseStudyUrl,
  parseShortText,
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

  // Postgres refuses a NUL, so it must be a 422 here and not a 500 there
  test("rejects control characters inside a name", () => {
    for (const name of ["Ma\u0000th", "Ma\tth", "Ma\nth"]) expect(parseName(name)).toBeNull();
    expect(parseName("\tMath\n")).toBe("Math");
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

describe("parseImportSubjects", () => {
  const one = (units: unknown) => parseImportSubjects([{ name: "Math", units }]);

  test("trims names and keeps units, with null for missing units", () => {
    expect(
      parseImportSubjects([
        { name: " CMSC 128 ", units: 3 },
        { name: "PE 2", units: null },
        { name: "NSTP 1" },
      ]),
    ).toEqual([
      { name: "CMSC 128", units: 3 },
      { name: "PE 2", units: null },
      { name: "NSTP 1", units: null },
    ]);
  });

  // a Form 5 lists the lecture row, then the lab row, of the same course
  test("keeps only the first of two names that differ in case", () => {
    expect(
      parseImportSubjects([
        { name: "CMSC 128", units: 3 },
        { name: "cmsc 128", units: null },
      ]),
    ).toEqual([{ name: "CMSC 128", units: 3 }]);
  });

  test("accepts 1 to 30 items", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ name: `Course ${i}` }));
    expect(parseImportSubjects(items)).toHaveLength(30);
    expect(parseImportSubjects([...items, { name: "One more" }])).toBeNull();
    expect(parseImportSubjects([])).toBeNull();
  });

  test("rejects anything that isn't an array", () => {
    expect(parseImportSubjects(undefined)).toBeNull();
    expect(parseImportSubjects({ name: "Math" })).toBeNull();
    expect(parseImportSubjects("Math")).toBeNull();
  });

  test("rejects the whole list when one item is bad", () => {
    const good = { name: "Math" };
    for (const bad of [null, "Math", 3, {}, { name: "  " }, { name: 42 }]) {
      expect(parseImportSubjects([good, bad])).toBeNull();
    }
  });

  test("rejects a bad item even when its name is a duplicate", () => {
    expect(
      parseImportSubjects([{ name: "Math" }, { name: "math", units: -1 }]),
    ).toBeNull();
  });

  test("accepts a name of 100 characters but not 101", () => {
    expect(parseImportSubjects([{ name: "a".repeat(100) }])).not.toBeNull();
    expect(parseImportSubjects([{ name: "a".repeat(101) }])).toBeNull();
  });

  test("rejects units that aren't a number above 0 and at most 30", () => {
    for (const units of [0, -3, 31, "3", true, NaN, Infinity]) {
      expect(one(units)).toBeNull();
    }
  });

  test("keeps what the user was shown for a course, and rejects anything else there", () => {
    expect(parseImportSubjects([{ name: "Math", seen: "archived" }])).toEqual([
      { name: "Math", units: null, seen: "archived" },
    ]);
    for (const seen of ["gone", 1, null, {}]) {
      expect(parseImportSubjects([{ name: "Math", seen }])).toBeNull();
    }
  });

  test("rounds units to one decimal before checking the range", () => {
    expect(one(1.25)).toEqual([{ name: "Math", units: 1.3 }]);
    expect(one(30.04)).toEqual([{ name: "Math", units: 30 }]);
    expect(one(0.04)).toBeNull();
  });
});

describe("parseStudyUrl", () => {
  test("trims a link and returns its full address", () => {
    expect(parseStudyUrl(" https://example.com/notes?id=1#p2 ")).toBe("https://example.com/notes?id=1#p2");
    expect(parseStudyUrl("HTTP://Example.com")).toBe("http://example.com/");
  });

  test("rejects anything that isn't an http or https link", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,hi",
      "file:///C:/notes.pdf",
      "ftp://example.com/notes",
      "example.com/notes",
      "https://",
      "   ",
      "",
    ]) {
      expect(parseStudyUrl(url)).toBeNull();
    }
  });

  test("rejects a value that isn't a string", () => {
    for (const value of [undefined, null, 42, {}, ["https://example.com"]]) {
      expect(parseStudyUrl(value)).toBeNull();
    }
  });

  test("rejects a username or password in the link", () => {
    expect(parseStudyUrl("https://user:secret@example.com")).toBeNull();
    expect(parseStudyUrl("https://user@example.com")).toBeNull();
  });

  // new URL would silently drop a tab or newline
  test("rejects control characters", () => {
    for (const url of ["https://exam\tple.com", "https://example.com/a\nb", "java\nscript:alert(1)", "https://example.com/\u0000"]) {
      expect(parseStudyUrl(url)).toBeNull();
    }
  });

  test("accepts 2048 characters but not 2049, counted after encoding", () => {
    const base = "https://example.com/";
    expect(parseStudyUrl(base + "a".repeat(2048 - base.length))).toHaveLength(2048);
    expect(parseStudyUrl(base + "a".repeat(2049 - base.length))).toBeNull();
    // each one becomes "%C3%A9"
    expect(parseStudyUrl(base + "\u00e9".repeat(400))).toBeNull();
  });
});

describe("parseShortText", () => {
  test("trims the text", () => {
    expect(parseShortText("  After dinner  ", 100)).toBe("After dinner");
  });

  test("reads null or blank as clearing it", () => {
    for (const value of [null, "", "   ", "\n"]) expect(parseShortText(value, 100)).toBeNull();
  });

  // undefined, so a missing key is never mistaken for clearing
  test("rejects a value that isn't a string", () => {
    for (const value of [undefined, 42, true, {}, ["hi"]]) {
      expect(parseShortText(value, 100)).toBeUndefined();
    }
  });

  test("accepts exactly max characters, counted after trimming", () => {
    expect(parseShortText(` ${"a".repeat(100)} `, 100)).toBe("a".repeat(100));
    expect(parseShortText("a".repeat(101), 100)).toBeUndefined();
  });

  test("rejects control characters inside the text", () => {
    for (const text of ["a\u0000b", "a\tb", "a\nb", "\u0000"]) {
      expect(parseShortText(text, 100)).toBeUndefined();
    }
  });
});
