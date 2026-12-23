// the calendar does the reminding: these build the event the student's own calendar app repeats

export type Reminder = { cue: string; time: string /* "19:30" */; days: number[] /* 0 = Sunday */ };

const TITLE = "Study time";
const MINUTES = 30;
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** The next chosen day at that local time, strictly after now. */
export function firstDate({ time, days }: Reminder, now: Date): Date {
  const [hours, minutes] = time.split(":").map(Number);
  // 7 days ahead covers "today only, and the time has passed"
  for (let ahead = 0; ahead <= 7; ahead++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hours, minutes);
    if (date > now && days.includes(date.getDay())) return date;
  }
  throw new Error("Pick at least one day.");
}

// "20261223T193000": local wall-clock time, with no zone on it
function stamp(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}T${two(date.getHours())}${two(date.getMinutes())}00`;
}

function weekly(days: number[]): string {
  return `RRULE:FREQ=WEEKLY;BYDAY=${[...days].sort().map((day) => BYDAY[day]).join(",")}`;
}

function details(cue: string, appUrl: string): string {
  return [cue, appUrl].filter(Boolean).join("\n");
}

// RFC 5545 TEXT escaping
function escapeText(text: string): string {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
}

// lines are at most 75 octets; a continuation starts with a space, which counts.
// for..of walks whole characters, so none is split
function fold(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > 75) {
      folded += "\r\n ";
      octets = 1;
    }
    folded += char;
    octets += size;
  }
  return folded;
}

export function icsFile(reminder: Reminder, now: Date, appUrl: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//StreakLy//Study time//EN",
    "BEGIN:VEVENT",
    // the same every time, so a calendar that matches on it updates the event instead of adding one
    "UID:study-time@streakly",
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART:${stamp(firstDate(reminder, now))}`,
    `DURATION:PT${MINUTES}M`,
    weekly(reminder.days),
    `SUMMARY:${TITLE}`,
    `DESCRIPTION:${escapeText(details(reminder.cue, appUrl))}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${TITLE}`,
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(reminder: Reminder, now: Date, appUrl: string, timeZone: string): string {
  const start = firstDate(reminder, now);
  const end = new Date(start);
  end.setMinutes(end.getMinutes() + MINUTES);
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: TITLE,
    dates: `${stamp(start)}/${stamp(end)}`,
    ctz: timeZone,
    details: details(reminder.cue, appUrl),
    recur: weekly(reminder.days),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
