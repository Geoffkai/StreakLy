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
  // the stored phase only moves on while Today is open and awake, so work out the real one
  const breakStart = pomodoro.phase === "focus" ? pomodoro.phaseStart + FOCUS_MS : pomodoro.phaseStart;
  const onBreak = pomodoro.phase === "break" || now >= breakStart;
  const phaseStart = onBreak ? breakStart : pomodoro.phaseStart;
  const left = (onBreak ? BREAK_MS : FOCUS_MS) - Math.max(0, now - phaseStart);
  if (left <= 0) return null;
  return {
    time: formatClock(Math.ceil(left / 1000)), // rounded up like PomodoroTimer, so both show the same second
    label: onBreak ? "Break" : (pomodoro.topicName ?? "Study session"),
  };
}
