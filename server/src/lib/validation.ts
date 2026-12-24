import type { SubjectMatch } from "../contract/api";

/** Trims a name. Non-strings, blank names and names with control characters become null, so one check rejects all. */
export function parseName(value: unknown): string | null {
  const parsedNamed = typeof value === "string" ? value.trim() : null;
  // Postgres refuses a NUL, which would surface as a 500
  const returnedNamed = parsedNamed === "" || /\p{Cc}/u.test(parsedNamed ?? "") ? null : parsedNamed;

  return returnedNamed;
}

export function parseHours(value: unknown): number | null {
  // hours must fit numeric(5,2) and be above zero (NFR_3)
  if (typeof value !== "number") {
    return null;
  }

  //TypeScript knows 'value' is a number from here on
  // round like numeric(5,2) will, so 0.001 or 999.996 get a 422 here instead of a 500 from Postgres
  const hours = Math.round(value * 100) / 100;
  if (hours <= 0 || hours > 999.99) {
    return null;
  }

  return hours;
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

/** Reads a web link to open next to the timer. Returns its full address, or null for anything unsafe to open or store. */
export function parseStudyUrl(value: unknown): string | null {
  const typed = typeof value === "string" ? value.trim() : "";
  // new URL drops tabs and newlines without a word, so look before parsing
  if (/\p{Cc}/u.test(typed) || !URL.canParse(typed)) return null;

  const url = new URL(typed);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // a password in a link would be saved in plain text
  if (url.username || url.password) return null;

  return url.href.length <= 2048 ? url.href : null;
}

/** Trims optional free text. null or blank returns null (clear it); anything unusable returns undefined. */
export function parseShortText(value: unknown, max: number): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;

  const text = value.trim();
  if (text === "") return null;
  return text.length > max || /\p{Cc}/u.test(text) ? undefined : text;
}

// time zones span utc-12 to utc+14, so a client's real today is at most one day off the server's utc date
export function isCurrentDay(date: string): boolean {
  const serverToday = new Date().toISOString().slice(0, 10);
  const diff = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${serverToday}T00:00:00Z`);
  return Math.abs(diff) <= 24 * 60 * 60 * 1000;
}

// seen is left out by clients from before it existed
export type ImportSubject = { name: string; units: number | null; seen?: SubjectMatch };

function isSubjectMatch(value: unknown): value is SubjectMatch {
  return value === "new" || value === "active" || value === "archived";
}

// subjects read off a Form 5: 1-30 items, any bad one rejects the whole list
export function parseImportSubjects(value: unknown): ImportSubject[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) return null;

  // keyed by lowercased name: a lecture row and its lab row are one course, the first wins
  const subjects = new Map<string, ImportSubject>();
  for (const item of value) {
    const name = parseName(item?.name);
    if (!name || name.length > 100) return null;

    let units: number | null = null;
    if (item.units !== null && item.units !== undefined) {
      if (typeof item.units !== "number") return null;
      // round like numeric(3,1) will, before the range check (see parseHours)
      units = Math.round(item.units * 10) / 10;
      // written this way so NaN fails too
      if (!(units > 0 && units <= 30)) return null;
    }

    const seen = item.seen;
    if (seen !== undefined && !isSubjectMatch(seen)) return null;

    const key = name.toLowerCase();
    if (!subjects.has(key)) subjects.set(key, { name, units, seen });
  }

  return [...subjects.values()];
}
