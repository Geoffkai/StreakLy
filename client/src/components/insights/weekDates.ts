// local-time date math for the week and month switchers (toLocalDate turns these into "YYYY-MM-DD")

// Monday of the week that holds `date`; getDay() counts from Sunday = 0, so shift it to Monday = 0
export function startOfWeek(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}

// building a new Date from y/m/d keeps local midnight and rolls over months on its own
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// "2026-12-03" -> local Date; new Date("2026-12-03") would read it as UTC midnight
export function fromLocalDate(text: string): Date {
  const [year, month, day] = text.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Dec 3
export function shortDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
