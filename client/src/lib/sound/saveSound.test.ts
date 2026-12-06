import { describe, expect, it } from "vitest";
import { FOCUS_MS } from "../../components/today/shared";
import { saveSoundFor, type SaveSource } from "./saveSound";

const NOW = Date.parse("2026-12-04T10:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();

function args(over: Partial<Parameters<typeof saveSoundFor>[0]> = {}) {
  const source: SaveSource = "manual";
  return {
    source,
    startedAt: iso(NOW - 10 * 60_000),
    endedAt: iso(NOW),
    localDate: "2026-12-04",
    today: "2026-12-04",
    studiedTodayBefore: false,
    now: NOW,
    ...over,
  };
}

describe("saveSoundFor", () => {
  it("plays logged for a stopwatch save that does not light the day", () => {
    expect(saveSoundFor(args({ source: "manual", studiedTodayBefore: true }))).toEqual({ sound: "logged", delayMs: 0 });
  });

  it("plays dayCounted when the save lights the day", () => {
    expect(saveSoundFor(args({ source: "manual" }))).toEqual({ sound: "dayCounted", delayMs: 0 });
  });

  it("delays dayCounted after an on-time auto block that lights the day", () => {
    const a = args({ source: "focus", startedAt: iso(NOW - FOCUS_MS) });
    expect(saveSoundFor(a)).toEqual({ sound: "dayCounted", delayMs: 1500 });
  });

  it("stays silent for an on-time auto block when the day was already counted", () => {
    const a = args({ source: "focus", startedAt: iso(NOW - FOCUS_MS), studiedTodayBefore: true });
    expect(saveSoundFor(a)).toEqual({ sound: null, delayMs: 0 });
  });

  it("stays silent for an auto block saved 5 minutes late", () => {
    const a = args({ source: "focus", startedAt: iso(NOW - FOCUS_MS - 5 * 60_000), endedAt: iso(NOW - 5 * 60_000) });
    expect(saveSoundFor(a)).toEqual({ sound: null, delayMs: 0 });
  });

  it("still plays logged for a manual 25-minute entry", () => {
    const a = args({
      source: "manual",
      startedAt: iso(NOW - 3 * 3_600_000 - FOCUS_MS),
      endedAt: iso(NOW - 3 * 3_600_000),
      studiedTodayBefore: true,
    });
    expect(saveSoundFor(a)).toEqual({ sound: "logged", delayMs: 0 });
  });

  it("plays logged for a session dated yesterday", () => {
    expect(saveSoundFor(args({ localDate: "2026-12-03" }))).toEqual({ sound: "logged", delayMs: 0 });
  });
});
