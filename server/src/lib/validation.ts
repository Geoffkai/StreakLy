export function parseName(value: unknown): string | null {
  const parsedNamed = typeof value === "string" ? value.trim() : null;
  const returnedNamed = parsedNamed === "" ? null : parsedNamed;

  return returnedNamed;
}

export function parseHours(value: unknown): number | null {
  // hours must fit numeric(5,2) and be above zero (NFR_3)
  if (typeof value !== "number") {
    return null;
  }

  //TypeScript knows 'value' is a number from here on
  if (value <= 0 || value > 999.99) {
    return null;
  }

  return value;
}

// accepts ISO string like "2026-11-26T01:00:00.000Z" (what toISOString() sends)
export function parseTimeStamp(value: unknown): Date | null {
  if (typeof value !== "string") return null;

  const date = new Date(value);
  // a string JS can't read gives an "Invalid Date", whose getTime() is NaN
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseLocalDate(value: unknown): string | null {
  //regex: 4 digits, dash, 2 digits, dash, 2 digits, and nothing else
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;

  // JS accepts year 0000 but Postgres has no year 0
  if (value < "0001") return null;

  //JS try to read it as a date
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return null; //e.g. month 13

  //JS rolls 2026-02-30 over to 2026-03-02; if the day changed, it wasnt' real
  return date.toISOString().slice(0, 10) === value ? value : null;
}

// time zones span utc-12 to utc+14, so a client's real today is at most one day off the server's utc date
export function isCurrentDay(date: string): boolean {
  const serverToday = new Date().toISOString().slice(0, 10);
  const diff = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${serverToday}T00:00:00Z`);
  return Math.abs(diff) <= 24 * 60 * 60 * 1000;
}
