import { describe, expect, it } from "vitest";
import { firstDate, googleCalendarUrl, icsFile, type Reminder } from "./reminder";

const APP = "https://streakly.example";
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// Wednesday 23 December 2026, local time, so the tests pass in any time zone
const NOW = new Date(2026, 11, 23, 20, 0);
const reminder = (changes: Partial<Reminder> = {}): Reminder => ({ cue: "After dinner", time: "19:30", days: EVERY_DAY, ...changes });

// what a calendar app reads back: folded lines joined again
const unfold = (ics: string) => ics.replaceAll("\r\n ", "");

describe("firstDate", () => {
  it("is today when the time is still ahead", () => {
    expect(firstDate(reminder({ time: "21:15" }), NOW)).toEqual(new Date(2026, 11, 23, 21, 15));
  });

  it("is the next chosen day once today's time has passed, or is exactly now", () => {
    expect(firstDate(reminder(), NOW)).toEqual(new Date(2026, 11, 24, 19, 30));
    expect(firstDate(reminder({ time: "20:00" }), NOW)).toEqual(new Date(2026, 11, 24, 20, 0));
  });

  it("wraps a full week when the only day is today and it has passed", () => {
    expect(firstDate(reminder({ days: [3] }), NOW)).toEqual(new Date(2026, 11, 30, 19, 30));
  });

  it("wraps from Saturday to Sunday, across the year", () => {
    const saturdayNight = new Date(2027, 0, 2, 23, 59);
    expect(firstDate(reminder({ time: "00:00", days: [0, 6] }), saturdayNight)).toEqual(new Date(2027, 0, 3, 0, 0));
  });

  it("is always a chosen day in the future", () => {
    for (const day of EVERY_DAY) {
      for (const time of ["00:00", "20:00", "23:59"]) {
        const date = firstDate(reminder({ time, days: [day] }), NOW);
        expect(date.getDay()).toBe(day);
        expect(date.getTime()).toBeGreaterThan(NOW.getTime());
      }
    }
  });

  it("refuses no days", () => {
    expect(() => firstDate(reminder({ days: [] }), NOW)).toThrow("Pick at least one day.");
  });
});

describe("icsFile", () => {
  it("is one weekly half-hour event in floating local time, with an alarm at the start", () => {
    const lines = unfold(icsFile(reminder({ days: [5, 1] }), NOW, APP)).split("\r\n");
    expect(lines).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//StreakLy//Study time//EN",
      "BEGIN:VEVENT",
      `UID:${NOW.getTime()}@streakly`,
      `DTSTAMP:${NOW.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
      "DTSTART:20261225T193000",
      "DURATION:PT30M",
      "RRULE:FREQ=WEEKLY;BYDAY=MO,FR",
      "SUMMARY:Study time",
      `DESCRIPTION:After dinner\\n${APP}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Study time",
      "TRIGGER:PT0S",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("escapes commas, semicolons, backslashes and line breaks", () => {
    const ics = unfold(icsFile(reminder({ cue: "Desk, lamp; a\\b\r\nEND:VEVENT\nx\ry" }), NOW, APP));
    expect(ics).toContain(`DESCRIPTION:Desk\\, lamp\\; a\\\\b\\nEND:VEVENT\\nx\\ny\\n${APP}\r\n`);
  });

  it("leaves only the app address when there is no cue", () => {
    expect(icsFile(reminder({ cue: "" }), NOW, APP)).toContain(`DESCRIPTION:${APP}\r\n`);
  });

  it("folds at 75 octets without splitting a character", () => {
    const cue = "📚 é漢".repeat(20);
    const ics = icsFile(reminder({ cue }), NOW, APP);
    for (const line of ics.split("\r\n")) {
      const bytes = new TextEncoder().encode(line);
      expect(bytes.length).toBeLessThanOrEqual(75);
      // half a surrogate pair would not survive the round trip
      expect(new TextDecoder().decode(bytes)).toBe(line);
    }
    expect(unfold(ics)).toContain(`DESCRIPTION:${cue}\\n${APP}`);
    expect(ics.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  });
});

describe("googleCalendarUrl", () => {
  it("round-trips awkward text through the query", () => {
    const cue = "Desk & lamp, #1; 50% + 📚\nthen bed";
    const url = googleCalendarUrl(reminder({ cue, days: [6, 0] }), NOW, APP, "Asia/Manila");
    expect(url.startsWith("https://calendar.google.com/calendar/render?action=TEMPLATE&")).toBe(true);
    expect(url).not.toMatch(/[\s#]/);
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      action: "TEMPLATE",
      text: "Study time",
      dates: "20261226T193000/20261226T200000",
      ctz: "Asia/Manila",
      details: `${cue}\n${APP}`,
      recur: "RRULE:FREQ=WEEKLY;BYDAY=SU,SA",
    });
  });

  it("ends on the next day when it starts late at night", () => {
    const url = googleCalendarUrl(reminder({ time: "23:45" }), NOW, APP, "UTC");
    expect(new URL(url).searchParams.get("dates")).toBe("20261223T234500/20261224T001500");
  });
});
