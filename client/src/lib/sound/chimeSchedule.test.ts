import { describe, expect, it } from "vitest";
import { BREAK_MS, FOCUS_MS, type RunningPomodoro } from "../../components/today/shared";
import { claimChime, dueEnd, inBreak, nextEnd, SAVE_SOUND_KEY, upcomingEnds } from "./chimeSchedule";

const PS = 1_700_000_000_000;
const focus: RunningPomodoro = { topicId: "t", phase: "focus", phaseStart: PS };
const breakPhase: RunningPomodoro = { topicId: "t", phase: "break", phaseStart: PS + FOCUS_MS };

describe("upcomingEnds", () => {
  it("lists the focus end and the break end during focus", () => {
    expect(upcomingEnds(focus)).toEqual([
      { kind: "focusEnd", at: PS + FOCUS_MS, key: `focusEnd:${PS + FOCUS_MS}` },
      { kind: "breakEnd", at: PS + FOCUS_MS + BREAK_MS, key: `breakEnd:${PS + FOCUS_MS + BREAK_MS}` },
    ]);
  });

  it("lists the focus end that started the break and the break end during a break", () => {
    expect(upcomingEnds(breakPhase)).toEqual([
      { kind: "focusEnd", at: PS + FOCUS_MS, key: `focusEnd:${PS + FOCUS_MS}` },
      { kind: "breakEnd", at: PS + FOCUS_MS + BREAK_MS, key: `breakEnd:${PS + FOCUS_MS + BREAK_MS}` },
    ]);
  });

  it("keeps the same keys before and after the focus to break write", () => {
    expect(upcomingEnds(breakPhase)).toEqual(upcomingEnds(focus));
  });

  it("focusEnd still due right after the break phase was written", () => {
    expect(dueEnd(breakPhase, breakPhase.phaseStart + 2_000)?.key).toBe(upcomingEnds(focus)[0].key);
  });

  it("has no ends when the pomodoro is cleared", () => {
    expect(upcomingEnds(null)).toEqual([]);
    expect(dueEnd(null, PS)).toBeNull();
    expect(nextEnd(null, PS)).toBeNull();
    expect(inBreak(null, PS)).toBe(false);
  });
});

describe("dueEnd", () => {
  const at = PS + FOCUS_MS;

  it("returns an end that just passed", () => {
    expect(dueEnd(focus, at + 5_000)?.kind).toBe("focusEnd");
  });

  it("returns nothing once the end is more than a minute old", () => {
    expect(dueEnd(focus, at + 61_000)).toBeNull();
  });

  it("returns nothing before the end", () => {
    expect(dueEnd(focus, at - 1)).toBeNull();
  });

  it("returns the latest end when both are within the window", () => {
    const late = at + BREAK_MS + 1_000;
    expect(dueEnd(focus, late)?.kind).toBe("breakEnd");
  });
});

describe("nextEnd", () => {
  it("returns the focus end before it and the break end after it", () => {
    expect(nextEnd(focus, PS + 1)?.kind).toBe("focusEnd");
    expect(nextEnd(focus, PS + FOCUS_MS + 1)?.kind).toBe("breakEnd");
  });

  it("returns null when every end has passed", () => {
    expect(nextEnd(focus, PS + FOCUS_MS + BREAK_MS + 1)).toBeNull();
  });
});

describe("inBreak", () => {
  it("is true between the computed ends while the stored phase is still focus", () => {
    expect(inBreak(focus, PS + FOCUS_MS + 1_000)).toBe(true);
    expect(inBreak(focus, PS + 1_000)).toBe(false);
  });

  it("is true during a stored break and false after it ends", () => {
    expect(inBreak(breakPhase, breakPhase.phaseStart + 1_000)).toBe(true);
    expect(inBreak(breakPhase, breakPhase.phaseStart + BREAK_MS + 1)).toBe(false);
  });
});

describe("claimChime", () => {
  const fakeStorage = () => {
    const map = new Map<string, string>();
    return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  };

  it("refuses a key already claimed", () => {
    const storage = fakeStorage();
    expect(claimChime("focusEnd:1", storage)).toBe(true);
    expect(claimChime("focusEnd:1", storage)).toBe(false);
    expect(claimChime("breakEnd:2", storage)).toBe(true);
  });

  it("keeps save sounds in their own slot so they never unclaim a chime", () => {
    const storage = fakeStorage();
    expect(claimChime("focusEnd:1", storage)).toBe(true);
    expect(claimChime("save:a|b", storage, SAVE_SOUND_KEY)).toBe(true);
    expect(claimChime("save:a|b", storage, SAVE_SOUND_KEY)).toBe(false);
    expect(claimChime("focusEnd:1", storage)).toBe(false);
  });
});
