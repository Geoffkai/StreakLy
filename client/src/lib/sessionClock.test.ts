import { describe, expect, it } from "vitest";
import { sessionClock } from "./sessionClock";

const START = Date.parse("2026-12-23T08:00:00.000Z");
const MIN = 60_000;
const timer = { topicId: "t1", topicName: "Limits", startedAt: new Date(START).toISOString() };
const focus = { topicId: "t1", topicName: "Limits", phase: "focus" as const, phaseStart: START };
const rest = { ...focus, phase: "break" as const };

describe("sessionClock", () => {
  it("is null with nothing running", () => {
    expect(sessionClock(null, null, START)).toBeNull();
  });

  it.each([
    [0, "00:00"],
    [18 * MIN + 59_999, "18:59"],
    [62 * MIN + 34_000, "1:02:34"],
    [-5_000, "00:00"], // the device clock was set back
  ])("counts a stopwatch up (%d ms)", (elapsed, time) => {
    expect(sessionClock(timer, null, START + elapsed)).toEqual({ time, label: "Limits" });
  });

  it.each([
    [0, "25:00"],
    [1, "25:00"],
    [18 * MIN, "07:00"],
    [25 * MIN - 1, "00:01"],
    [-5_000, "25:00"],
  ])("counts a focus block down (%d ms)", (elapsed, time) => {
    expect(sessionClock(null, focus, START + elapsed)).toEqual({ time, label: "Limits" });
  });

  it.each([
    [0, "05:00"],
    [4 * MIN + 30_000, "00:30"],
    [-5_000, "05:00"],
  ])("counts a break down (%d ms)", (elapsed, time) => {
    expect(sessionClock(null, rest, START + elapsed)).toEqual({ time, label: "Break" });
  });

  it("moves on by itself when the tab hasn't stored the next phase yet", () => {
    expect(sessionClock(null, focus, START + 25 * MIN)).toEqual({ time: "05:00", label: "Break" });
    expect(sessionClock(null, focus, START + 29 * MIN)).toEqual({ time: "01:00", label: "Break" });
    expect(sessionClock(null, focus, START + 30 * MIN)).toBeNull();
    expect(sessionClock(null, rest, START + 5 * MIN)).toBeNull();
  });

  it("has a name for a session saved without one", () => {
    expect(sessionClock({ topicId: "t1", startedAt: timer.startedAt }, null, START)?.label).toBe("Study session");
    expect(sessionClock(null, { ...focus, topicName: undefined }, START)?.label).toBe("Study session");
  });
});
