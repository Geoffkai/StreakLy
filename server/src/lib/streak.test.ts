import { describe, test, expect } from "vitest";
import { computeStreak } from "./streak";

// day 1 = 2026-06-01
function day(n: number): string {
  return new Date(Date.UTC(2026, 5, n)).toISOString().slice(0, 10);
}

describe("computeStreak", () => {
  test.each<{
    name: string;
    days: number[];
    today: number;
    current: number;
    longest: number;
    spare: number[];
  }>([
    { name: "a run ending today", days: [1, 2, 3], today: 3, current: 3, longest: 3, spare: [] },
    { name: "a run ending yesterday", days: [1, 2, 3], today: 4, current: 3, longest: 3, spare: [] },
    { name: "yesterday missed, today still open", days: [1, 2, 3], today: 5, current: 3, longest: 3, spare: [4] },
    { name: "two missed days in a row", days: [1, 2, 3], today: 6, current: 0, longest: 3, spare: [] },
    { name: "one missed day carried", days: [1, 2, 4], today: 4, current: 3, longest: 3, spare: [3] },
    { name: "every other day", days: [1, 3, 5, 7, 9], today: 9, current: 2, longest: 2, spare: [8] },
    { name: "missed days 6 apart", days: [1, 2, 4, 5, 6, 7, 8, 10], today: 10, current: 6, longest: 7, spare: [9] },
    { name: "missed days 7 apart", days: [1, 2, 4, 5, 6, 7, 8, 9, 11], today: 11, current: 9, longest: 9, spare: [3, 10] },
    { name: "yesterday missed too soon after the last one", days: [1, 2, 4, 5], today: 7, current: 2, longest: 4, spare: [6] },
    { name: "no study days", days: [], today: 1, current: 0, longest: 0, spare: [] },
    { name: "a day after today", days: [1, 2, 3], today: 2, current: 2, longest: 2, spare: [] },
  ])("$name", ({ days, today, current, longest, spare }) => {
    expect(computeStreak(days.map(day), day(today))).toEqual({
      current,
      longest,
      studied_today: days.includes(today),
      spare_days: spare.map(day),
    });
  });

  test.each([
    { name: "a month end", days: ["2026-04-29", "2026-05-01"], spare: "2026-04-30" },
    { name: "a leap day", days: ["2028-02-28", "2028-03-01"], spare: "2028-02-29" },
    { name: "a year end", days: ["2026-12-30", "2027-01-01"], spare: "2026-12-31" },
  ])("carries a missed day across $name", ({ days, spare }) => {
    expect(computeStreak(days, days[1])).toEqual({
      current: 2,
      longest: 2,
      studied_today: true,
      spare_days: [spare],
    });
  });

  test("counts February 28 to March 1 as consecutive outside a leap year", () => {
    expect(computeStreak(["2027-02-28", "2027-03-01"], "2027-03-01")).toMatchObject({
      current: 2,
      spare_days: [],
    });
  });

  describe("every pattern of 12 days", () => {
    const TODAY = 12;
    const dates = Array.from({ length: TODAY }, (_, i) => day(i + 1));

    // bit i set = day i + 1 studied
    function streakOf(pattern: number) {
      return computeStreak(
        dates.filter((_, i) => pattern & (1 << i)),
        dates[TODAY - 1],
      );
    }

    // the written rule, checked directly: try every stretch from one study day to a later end
    function naive(pattern: number) {
      const studied = (n: number) => (pattern & (1 << (n - 1))) !== 0;
      let longest = 0;
      let current = 0;
      let spare: number[] = [];

      for (let start = 1; start <= TODAY; start++) {
        if (!studied(start)) continue;
        for (let end = start; end <= TODAY; end++) {
          const stretch = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          const missed = stretch.filter((n) => !studied(n));
          // 7 apart also rules out two in a row
          if (missed.some((m, i) => i > 0 && m - missed[i - 1] < 7)) continue;

          const count = stretch.length - missed.length;
          longest = Math.max(longest, count);
          // still going: only today itself may be left open
          if (end >= TODAY - 1 && studied(TODAY) === (end === TODAY) && count > current) {
            current = count;
            spare = missed;
          }
        }
      }
      return { current, longest, studied_today: studied(TODAY), spare_days: spare.map(day) };
    }

    const patterns = Array.from({ length: 1 << TODAY }, (_, pattern) => pattern);

    test("matches a search of every stretch", () => {
      expect(patterns.map(streakOf)).toEqual(patterns.map(naive));
    });

    test("adding a study day, however late, never lowers either number", () => {
      const results = patterns.map(streakOf);
      const lowered = patterns.filter((pattern) =>
        dates.some((_, i) => {
          const more = results[pattern | (1 << i)];
          return more.current < results[pattern].current || more.longest < results[pattern].longest;
        }),
      );
      expect(lowered).toEqual([]);
    });

    test("studying today adds exactly 1 to a live streak", () => {
      const todayBit = 1 << (TODAY - 1);
      const wrong = patterns.filter((pattern) => {
        const { current } = streakOf(pattern);
        if (pattern & todayBit || current === 0) return false;
        return streakOf(pattern | todayBit).current !== current + 1;
      });
      expect(wrong).toEqual([]);
    });
  });
});
