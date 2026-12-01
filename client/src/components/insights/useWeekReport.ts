import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { localToday, toLocalDate } from "../../lib/dates";
import { addDays, fromLocalDate } from "./weekDates";

export type SubjectTotal = {
  subject_id: string;
  subject_name: string;
  total_seconds: number;
};

export type Report = {
  from: string;
  to: string;
  total_seconds: number;
  days_studied: number;
  session_count: number;
  subjects: SubjectTotal[];
};

export type WeekDay = { name: string; date: string; seconds: number };

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Analytics (this week) and Reports (any week) both need the totals and the per-day split
export function useWeekReport(from: string, refreshKey: number) {
  const [report, setReport] = useState<Report | null>(null);
  const [days, setDays] = useState<{ date: string; total_seconds: number }[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  const to = toLocalDate(addDays(fromLocalDate(from), 6));

  useEffect(() => {
    async function load() {
      try {
        // the report has the totals, the calendar has the per-day split
        const [reportData, calendarData] = await Promise.all([
          apiFetch(`/reports/weekly?from=${from}`),
          apiFetch(`/progress/calendar?from=${from}&to=${to}`),
        ]);
        setReport(reportData.report);
        setDays(calendarData.days);
        setError("");
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Could not load the report",
        );
      }
    }
    load();
  }, [from, to, refreshKey, attempt]);

  const today = localToday();
  // one entry per weekday; days without a row from the server are 0
  const week: WeekDay[] = DAY_NAMES.map((name, i) => {
    const date = toLocalDate(addDays(fromLocalDate(from), i));
    const seconds = days.find((d) => d.date === date)?.total_seconds ?? 0;
    return { name: date === today ? "Today" : name, date, seconds };
  });

  return {
    // hide the old week's numbers while a newly picked week loads
    report: report?.from === from ? report : null,
    week,
    error,
    retry: () => {
      setError("");
      setAttempt(attempt + 1);
    },
  };
}
