import {
  BREAK_MS,
  FOCUS_MS,
  formatClock,
  type RunningPomodoro,
  type RunningTimer,
} from "../components/today/shared";

/** What the floating timer shows, or null when nothing is running. */
export function sessionClock(
  timer: RunningTimer | null,
  pomodoro: RunningPomodoro | null,
  now: number,
): { time: string; label: string } | null {
  if (timer) {
    const seconds = Math.floor(Math.max(0, now - Date.parse(timer.startedAt)) / 1000);
    return { time: formatClock(seconds), label: timer.topicName ?? "Study session" };
  }
  if (!pomodoro) return null;
  const length = pomodoro.phase === "focus" ? FOCUS_MS : BREAK_MS;
  // rounded up like PomodoroTimer, so both show the same second
  const left = Math.ceil(Math.max(0, length - Math.max(0, now - pomodoro.phaseStart)) / 1000);
  return {
    time: formatClock(left),
    label: pomodoro.phase === "break" ? "Break" : (pomodoro.topicName ?? "Study session"),
  };
}
