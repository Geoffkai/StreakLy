import { toLocalDate } from "../../lib/dates";
import type {
  CalendarResponse,
  Json,
  PlanItemResponse,
  SessionResponse,
  StreakResponse,
  TopicProgressResponse,
} from "../../../../server/src/contract/api";

// shapes from the server, derived from its contract
export type Streak = Json<StreakResponse>["streak"];
export type Topic = Json<TopicProgressResponse>["topics"][number];
export type PlanItem = Json<PlanItemResponse>["item"];
export type CalendarDay = Json<CalendarResponse>["days"][number];
// what the client sends to POST /sessions
export type NewSession = {
  topic_id: string;
  started_at: string;
  ended_at: string;
  local_date: string;
  is_shared: boolean;
};
export type Session = Json<SessionResponse>["session"];

// a running stopwatch or pomodoro lives in localStorage so a refresh or a tab change doesn't lose it
const TIMER_KEY = "streakly.timer";
const POMODORO_KEY = "streakly.pomodoro";
// same-tab writes don't fire "storage", so the running-session bar listens for this instead
const SESSION_EVENT = "streakly:session";

// topicName is for the tab title on every page; timers saved before it existed have none
export type RunningTimer = { topicId: string; topicName?: string; startedAt: string };
export type RunningPomodoro = {
  topicId: string;
  topicName?: string;
  phase: "focus" | "break";
  phaseStart: number;
};
export const FOCUS_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // corrupted value: treat as nothing running
  }
}

function write(key: string, value: unknown) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function readRunningTimer(): RunningTimer | null {
  return readJson<RunningTimer>(TIMER_KEY);
}

export function saveRunningTimer(timer: RunningTimer) {
  write(TIMER_KEY, timer);
}

export function clearRunningTimer() {
  write(TIMER_KEY, null);
}

export function readPomodoro(): RunningPomodoro | null {
  return readJson<RunningPomodoro>(POMODORO_KEY);
}

export function savePomodoro(pomodoro: RunningPomodoro) {
  write(POMODORO_KEY, pomodoro);
}

export function clearPomodoro() {
  write(POMODORO_KEY, null);
}

export function isSessionRunning() {
  return readRunningTimer() !== null || readPomodoro() !== null;
}

export function subscribeSession(onChange: () => void) {
  window.addEventListener(SESSION_EVENT, onChange);
  window.addEventListener("storage", onChange); // another browser tab
  return () => {
    window.removeEventListener(SESSION_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// a stopwatch past 4 hours was probably left running (overnight), so ask before saving it
const OVERNIGHT_MS = 4 * 60 * 60 * 1000;
export function isOvernight(startedAt: string) {
  return Date.now() - Date.parse(startedAt) > OVERNIGHT_MS;
}

// a plan item is done once today's time reaches its estimate
export function isDone(studiedSeconds: number, estimateSeconds: number) {
  return studiedSeconds > 0 && studiedSeconds >= estimateSeconds;
}

// a Date -> "14:05", the value an <input type="time"> uses
export function toTimeInput(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// the focus screen's controls (Ember Evolved .night .btn-primary, night alerts)
export const NIGHT_PRIMARY =
  "flex min-h-14 w-full min-w-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-ember-night px-4 text-center text-base font-bold text-night transition-[transform,background-color,border-color,color] duration-160 ease-out hover:bg-[#FF9E6A] active:scale-97 aria-disabled:cursor-not-allowed aria-disabled:opacity-60";
export const NIGHT_QUIET =
  "flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-night-3 bg-night-2 px-4 text-sm font-bold text-moon transition hover:bg-night-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-60";
export const NIGHT_ALERT = "rounded-xl bg-night-2 px-3.5 py-3 text-sm font-semibold text-ember-night";

// 754 -> "12:34", 3754 -> "1:02:34"
export function formatClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// "YYYY-MM-DD" -> a local Date; new Date("YYYY-MM-DD") would read it as UTC midnight
export function fromLocalDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: string, days: number): string {
  const d = fromLocalDate(date);
  d.setDate(d.getDate() + days);
  return toLocalDate(d);
}
