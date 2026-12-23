// "Adjust time" on the saved card: whole minutes, and only ever shorter than what was timed

/** Rounded like formatDuration, so the box opens on the same number as "Logged: 53m". Left as it is, nothing is sent. */
export function prefillMinutes(durationSeconds: number): number {
  return Math.round(durationSeconds / 60);
}

/** "" when the typed minutes are fine, otherwise the message to show. */
export function minutesProblem(typed: string, max: number): string {
  const text = typed.trim();
  const minutes = Number(text);
  // the digits check also refuses what Number() would take, like "1e1"
  return /^\d+$/.test(text) && minutes >= 1 && minutes <= max ? "" : `Enter whole minutes, from 1 to ${max}.`;
}
