// "YYYY-MM-DD" in the browser's own time zone; toISOString() would give the UTC day (D22)
export function toLocalDate(date: Date): string {
  return date.toLocaleDateString("en-CA");
}

export function localToday(): string {
  return toLocalDate(new Date());
}

// the design's format: 5400 -> "1h 30m", 7200 -> "2h 00m", 300 -> "5m"
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h === 0 ? `${m}m` : `${h}h ${String(m).padStart(2, "0")}m`;
}
