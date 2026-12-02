// a running stopwatch / pomodoro lives here until it's saved; the next account on this device must not see it
export const TIMER_KEYS = ["streakly.timer", "streakly.pomodoro"];

export function clearTimers() {
  TIMER_KEYS.forEach((key) => localStorage.removeItem(key));
}
