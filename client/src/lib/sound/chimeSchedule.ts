import { BREAK_MS, FOCUS_MS, type RunningPomodoro } from "../../components/today/shared";

export type ChimeKind = "focusEnd" | "breakEnd";
export type ChimeEnd = { kind: ChimeKind; at: number; key: string };

// an end older than this is not rung (a tab that slept through it, or a reload long after)
export const LATE_MS = 60_000;
const CHIME_KEY = "streakly.chime";
// two tabs on one pomodoro both save its block; the save sound has its own slot so it can't unclaim a chime
export const SAVE_SOUND_KEY = "streakly.saveSound";

function end(kind: ChimeKind, at: number): ChimeEnd {
  return { kind, at, key: `${kind}:${at}` };
}

// both ends are computed from phaseStart, so the breakEnd key is the same before and after the focus -> break write
export function upcomingEnds(p: RunningPomodoro | null): ChimeEnd[] {
  if (!p) return [];
  if (p.phase === "focus") {
    return [end("focusEnd", p.phaseStart + FOCUS_MS), end("breakEnd", p.phaseStart + FOCUS_MS + BREAK_MS)];
  }
  // the break began exactly at the focus end, so its focusEnd key matches the one computed from the focus phase;
  // a timer that writes the break first can't make the bell go missing
  return [end("focusEnd", p.phaseStart), end("breakEnd", p.phaseStart + BREAK_MS)];
}

export function dueEnd(p: RunningPomodoro | null, now: number): ChimeEnd | null {
  const due = upcomingEnds(p).filter((e) => e.at <= now && now - e.at <= LATE_MS);
  return due.length ? due[due.length - 1] : null;
}

export function nextEnd(p: RunningPomodoro | null, now: number): ChimeEnd | null {
  return upcomingEnds(p).find((e) => e.at > now) ?? null;
}

// the stored phase can still say focus for a moment after the focus end passes, so go by the computed ends
export function inBreak(p: RunningPomodoro | null, now: number): boolean {
  const ends = upcomingEnds(p);
  if (!ends.length) return false;
  const breakEnd = ends[ends.length - 1].at;
  return now >= breakEnd - BREAK_MS && now < breakEnd;
}

// one tab wins each chime: the first to write the key rings, the rest see it already claimed
export function claimChime(
  key: string,
  storage: Pick<Storage, "getItem" | "setItem">,
  slot: string = CHIME_KEY,
): boolean {
  if (storage.getItem(slot) === key) return false;
  storage.setItem(slot, key);
  return true;
}
