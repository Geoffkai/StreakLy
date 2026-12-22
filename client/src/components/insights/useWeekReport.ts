import { useEffect, useState } from "react";
import { apiFetch, cachedGet } from "../../lib/api";
import type { CalendarResponse, Json, WeeklyReportResponse } from "../../../../server/src/contract/api";
import { localToday, toLocalDate } from "../../lib/dates";
import { saveCount } from "../../lib/listCount";
import { addDays, fromLocalDate } from "./weekDates";

export type Report = Json<WeeklyReportResponse>["report"];
export type SubjectTotal = Report["subjects"][number];

export type WeekDay = { name: string; date: string; seconds: number };

type CalendarDay = Json<CalendarResponse>["days"][number];
// one week's report and per-day split, kept together so the squares always match the numbers
type Loaded = { from: string; report: Report; days: CalendarDay[] };

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function paths(from: string) {
  const to = toLocalDate(addDays(fromLocalDate(from), 6));
  return [`/reports/weekly?from=${from}`, `/progress/calendar?from=${from}&to=${to}`] as const;
}

function fromCache(from: string): Loaded | undefined {
  const [reportPath, calendarPath] = paths(from);
  const reportData = cachedGet<Json<WeeklyReportResponse>>(reportPath);
  const calendarData = cachedGet<Json<CalendarResponse>>(calendarPath);
  if (!reportData || !calendarData) return undefined;
  return { from, report: reportData.report, days: calendarData.days };
}

// Analytics (this week) and Reports (any week) both need the totals and the per-day split
export function useWeekReport(from: string, refreshKey: number) {
  const [loaded, setLoaded] = useState(() => fromCache(from));
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  useEffect(() => {
    let ignore = false; // a reply for a week the user already left
    async function load() {
      try {
        const [reportPath, calendarPath] = paths(from);
        // the report has the totals, the calendar has the per-day split
        const [reportData, calendarData] = await Promise.all([
          apiFetch<Json<WeeklyReportResponse>>(reportPath),
          apiFetch<Json<CalendarResponse>>(calendarPath),
        ]);
        if (ignore) return;
        setLoaded({ from, report: reportData.report, days: calendarData.days });
        saveCount("balance", reportData.report.subjects.length);
        setError("");
      } catch (error) {
        if (ignore) return;
        setError(
          error instanceof Error ? error.message : "Could not load the report",
        );
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [from, refreshKey, attempt]);

  // a newly picked week shows its cached reply at once, else the last week stays up (dimmed) until it lands
  const shown = loaded?.from === from ? loaded : (fromCache(from) ?? loaded);

  const today = localToday();
  // one entry per weekday; days without a row from the server are 0
  const week: WeekDay[] = DAY_NAMES.map((name, i) => {
    const date = toLocalDate(addDays(fromLocalDate(shown?.from ?? from), i));
    const seconds = shown?.days.find((d) => d.date === date)?.total_seconds ?? 0;
    return { name: date === today ? "Today" : name, date, seconds };
  });

  return {
    report: shown?.report ?? null,
    week,
    refreshing: shown !== undefined && shown.from !== from,
    error,
    retry: () => {
      setError("");
      setAttempt(attempt + 1);
    },
  };
}
