import { useState } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  DownloadSimpleIcon,
} from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import type { Json, SessionsResponse } from "../../../../server/src/contract/api";
import { formatDuration, toLocalDate } from "../../lib/dates";
import { ALERT, BTN_QUIET, FADE_IN, HEADING, ICON_BTN, SHEET, STALE } from "../ui/classes";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import LoadError from "./LoadError";
import WeekStats, { WeekStatsSkeleton } from "./WeekStats";
import { downloadSessionsCsv } from "./exportCsv";
import { useWeekReport, type WeekDay } from "./useWeekReport";
import { addDays, shortDate, startOfWeek } from "./weekDates";

// "1.5h" / "40m": formatDuration's "1h 30m" doesn't fit a narrow column
function shortHours(seconds: number) {
  if (seconds === 0) return "0";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${Math.round(seconds / 1800) / 2}h`;
}

// Reports tab: the weekly summary for any past week, plus that week's CSV
export default function WeeklyReport({ refreshKey }: { refreshKey: number }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const from = toLocalDate(weekStart);
  const to = toLocalDate(addDays(weekStart, 6));
  // while a new week loads, the last one stays up dimmed (refreshing)
  const { report, week, refreshing, error, retry } = useWeekReport(from, refreshKey);

  const isThisWeek = from === toLocalDate(startOfWeek(new Date()));
  const range = `${shortDate(weekStart)} – ${shortDate(addDays(weekStart, 6))}`;

  function changeWeek(step: number) {
    // aria-disabled, not disabled: disabling the focused arrow would drop focus to <body>
    if (step > 0 && isThisWeek) return;
    setExportError("");
    setWeekStart(addDays(weekStart, step * 7));
  }

  async function exportWeek() {
    if (exporting || refreshing || report?.session_count === 0) return;
    setExporting(true);
    setExportError("");
    try {
      const data = await apiFetch<Json<SessionsResponse>>(`/sessions?from=${from}&to=${to}`);
      downloadSessionsCsv(data.sessions, `streakly-week-${from}.csv`);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Could not export the week",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-labelledby="week-h">
      {/* the selected "Weekly summary" chip already says it on screen; screen readers still get a labelled section */}
      {/* desk hides the chips and shows both reports, so the heading becomes visible there */}
      <h2 id="week-h" className="sr-only desk:not-sr-only desk:font-display desk:text-xl desk:font-[750] desk:tracking-[-0.02em]">
        Weekly summary
      </h2>

      {/* Week switcher */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Previous week"
          onClick={() => changeWeek(-1)}
          className={ICON_BTN}
        >
          <CaretLeftIcon aria-hidden className="size-5" />
        </button>
        <p aria-live="polite" className="min-w-0 text-center">
          <span className="block font-bold">
            {isThisWeek ? "This week" : range}
          </span>
          {isThisWeek && (
            <span className="block text-[13px] font-[550] text-ink-3">
              {range}
            </span>
          )}
        </p>
        <button
          type="button"
          aria-label="Next week"
          aria-disabled={isThisWeek}
          onClick={() => changeWeek(1)}
          className={`${ICON_BTN} aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent`}
        >
          <CaretRightIcon aria-hidden className="size-5" />
        </button>
      </div>

      {error ? (
        <LoadError message={error} onRetry={retry} />
      ) : report === null ? (
        <SkeletonRegion>
          <WeekStatsSkeleton />
          <DailyHoursSkeleton />
          <div className="mt-4">
            <Skeleton className="h-11 w-full rounded-2xl sm:w-44" />
            <SkeletonLine className="mt-1.5 w-64 max-w-full text-[13px]" />
          </div>
        </SkeletonRegion>
      ) : (
        <div aria-busy={refreshing || undefined} className={`${FADE_IN} ${refreshing ? STALE : ""}`}>
          <WeekStats report={report} week={week} />
          <DailyHours week={week} />

          <div className="mt-4">
            <button
              type="button"
              onClick={exportWeek}
              aria-disabled={exporting || refreshing || report.session_count === 0}
              className={`${BTN_QUIET} w-full text-[15px] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 sm:w-auto`}
            >
              <DownloadSimpleIcon aria-hidden className="size-5" />
              {exporting ? "Exporting…" : "Export this week"}
            </button>
            <p className="mt-1.5 text-[13px] font-[550] text-ink-3">
              {report.session_count === 0
                ? "No sessions to export this week."
                : "Downloads this week's sessions as a CSV file."}
            </p>
            {exportError && (
              <p role="alert" className={`mt-2 ${ALERT}`}>
                {exportError}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// Daily hours at about eight squares (4 hours) a day, the usual height of a studied week
function DailyHoursSkeleton() {
  return (
    <div className={`mt-3 p-4 ${SHEET}`}>
      <h3 className={`${HEADING} text-base`}>Daily hours</h3>
      <p className="mt-1 mb-3.5 text-[13px] font-[550] text-ink-3">
        Each square is 30 minutes
      </p>
      <div className="flex items-end gap-0.5 sm:gap-1">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.25">
            <SkeletonLine className="w-5 text-xs" />
            {/* 8 squares and their 7 gaps: 8 x 16 + 7 x 3 (desk 8 x 22 + 7 x 3) */}
            <Skeleton className="h-[149px] w-full max-w-5.5 rounded-sm desk:h-[197px]" />
            <SkeletonLine className="w-6 text-[11px] sm:text-xs" />
          </div>
        ))}
      </div>
    </div>
  );
}

// stacked 30-minute squares, one column per day; ember like the Brand board, today one step deeper
function DailyHours({ week }: { week: WeekDay[] }) {
  // an empty week gets one calm line, not seven empty squares
  if (week.every((d) => d.seconds === 0)) {
    return (
      <div className={`mt-3 p-4 ${SHEET}`}>
        <h3 className={`${HEADING} text-base`}>Daily hours</h3>
        <p className="mt-1 text-[15px] text-ink-2">No study time this week.</p>
      </div>
    );
  }

  return (
    <div className={`mt-3 p-4 ${SHEET}`}>
      <h3 className={`${HEADING} text-base`}>Daily hours</h3>
      <p className="mt-1 mb-3.5 text-[13px] font-[550] text-ink-3">
        Each square is 30 minutes
      </p>
      <div
        role="img"
        aria-label={week
          .map((d) => `${d.name} ${formatDuration(d.seconds)}`)
          .join(", ")}
        // gap-0.5 leaves each of the seven columns ~35px at 320px, enough for the "Today" label
        // no min height: the tallest day sets the chart height, so no empty band above the bars
        className="flex items-end gap-0.5 sm:gap-1"
      >
        {week.map((d) => {
          // at least one square, so a short session still shows up
          const squares =
            d.seconds === 0 ? 0 : Math.max(1, Math.round(d.seconds / 1800));
          const isToday = d.name === "Today";
          return (
            <div
              key={d.date}
              className="flex min-w-0 flex-1 flex-col items-center gap-1.25"
            >
              <span
                className={`text-xs ${isToday ? "font-extrabold text-ink" : "font-bold text-ink-2"}`}
              >
                {shortHours(d.seconds)}
              </span>
              {/* desk: 22px squares, so an 8-hour day (16 squares) stays under 400px tall */}
              <span className="flex w-full max-w-5.5 flex-col-reverse gap-0.75">
                {squares === 0 ? (
                  <span className="h-4 w-full rounded-sm border-[1.5px] border-dashed border-ink-3 desk:h-5.5" />
                ) : (
                  Array.from({ length: squares }, (_, i) => (
                    <span
                      key={i}
                      className={`h-4 w-full rounded-sm desk:h-5.5 ${isToday ? "bg-ember-deep" : "bg-ember"}`}
                    />
                  ))
                )}
              </span>
              <span
                className={`text-[11px] sm:text-xs ${isToday ? "font-extrabold text-ink" : "font-[650] text-ink-3"}`}
              >
                {d.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
