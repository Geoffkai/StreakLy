import { describe, expect, it } from "vitest";
import { sessionTitle, showTitle } from "./sessionTitle";

const START = Date.parse("2026-12-23T08:00:00.000Z");
const MIN = 60_000;
const timer = { topicId: "t1", topicName: "Limits", startedAt: new Date(START).toISOString() };
const focus = { topicId: "t1", topicName: "Limits", phase: "focus" as const, phaseStart: START };
const rest = { ...focus, phase: "break" as const };

describe("sessionTitle", () => {
  it("is null with nothing running", () => {
    expect(sessionTitle(null, null, START)).toBeNull();
  });

  it.each([
    [0, "0 min · Limits"],
    [18 * MIN + 59_000, "18 min · Limits"],
    [59 * MIN + 59_999, "59 min · Limits"],
    [60 * MIN, "1h 00m · Limits"],
    [62 * MIN, "1h 02m · Limits"],
    [-5_000, "0 min · Limits"], // the device clock was set back
  ])("counts a timer up in whole minutes (%d ms)", (elapsed, title) => {
    expect(sessionTitle(timer, null, START + elapsed)).toBe(title);
  });

  it.each([
    [0, "25 min left · Limits"],
    [18 * MIN, "7 min left · Limits"],
    [18 * MIN + 1, "7 min left · Limits"],
    [24 * MIN + 59_000, "1 min left · Limits"],
    [25 * MIN, null],
    [-5_000, "25 min left · Limits"],
  ])("counts a focus block down, rounded up (%d ms)", (elapsed, title) => {
    expect(sessionTitle(null, focus, START + elapsed)).toBe(title);
  });

  it.each([
    [2 * MIN, "Break · 3 min left"],
    [5 * MIN, null],
  ])("counts a break down (%d ms)", (elapsed, title) => {
    expect(sessionTitle(null, rest, START + elapsed)).toBe(title);
  });

  it("says Study session when the name wasn't saved", () => {
    expect(sessionTitle({ ...timer, topicName: undefined }, null, START)).toBe("0 min · Study session");
    expect(sessionTitle(null, { ...focus, topicName: undefined }, START)).toBe("25 min left · Study session");
  });
});

describe("showTitle", () => {
  it("shows ours, follows it, then puts the page's own back", () => {
    const el = { textContent: "Today" };
    let shown = showTitle(null, el, "1 min · Limits");
    expect(el.textContent).toBe("1 min · Limits");
    shown = showTitle(shown, el, "2 min · Limits");
    expect(el.textContent).toBe("2 min · Limits");
    expect(showTitle(shown, el, null)).toBeNull();
    expect(el.textContent).toBe("Today");
  });

  it("takes a title the page changed meanwhile as the page's own", () => {
    const el = { textContent: "Topics" };
    let shown = showTitle(null, el, "1 min · Limits");
    el.textContent = "Calculus";
    shown = showTitle(shown, el, "1 min · Limits");
    expect(el.textContent).toBe("1 min · Limits");
    showTitle(shown, el, null);
    expect(el.textContent).toBe("Calculus");
  });

  it("leaves a title the page changed alone when the session ends", () => {
    const el = { textContent: "Topics" };
    const shown = showTitle(null, el, "1 min · Limits");
    el.textContent = "Calculus";
    showTitle(shown, el, null);
    expect(el.textContent).toBe("Calculus");
  });

  it("puts the old element's title back when a route change brings a new one", () => {
    const fallback = { textContent: "StreakLy" };
    const page = { textContent: "Today" };
    const shown = showTitle(null, fallback, "1 min · Limits");
    const next = showTitle(shown, page, "1 min · Limits");
    expect(fallback.textContent).toBe("StreakLy");
    expect(page.textContent).toBe("1 min · Limits");
    showTitle(next, page, null);
    expect(page.textContent).toBe("Today");
  });
});
