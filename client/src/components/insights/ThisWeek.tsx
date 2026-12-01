import { Link } from "react-router";
import { CircleDashedIcon } from "@phosphor-icons/react";
import { formatDuration, toLocalDate } from "../../lib/dates";
import { BTN_QUIET, HEADING, SHEET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import LoadError from "./LoadError";
import WeekStats from "./WeekStats";
import { useWeekReport, type SubjectTotal } from "./useWeekReport";
import { startOfWeek } from "./weekDates";

// Analytics tab: this week's totals and how the time splits across subjects
export default function ThisWeek({ refreshKey }: { refreshKey: number }) {
  const from = toLocalDate(startOfWeek(new Date()));
  const { report, week, error, retry } = useWeekReport(from, refreshKey);

  return (
    <section aria-labelledby="this-week-h">
      <h2 id="this-week-h" className={`${HEADING} text-[17px]`}>
        This week
      </h2>
      {error ? (
        <LoadError message={error} onRetry={retry} />
      ) : report === null ? (
        <p className="mt-3 text-sm text-ink-3">Loading…</p>
      ) : (
        <>
          <WeekStats report={report} week={week} />
          <SubjectBalance subjects={report.subjects} />
        </>
      )}
    </section>
  );
}

function SubjectBalance({ subjects }: { subjects: SubjectTotal[] }) {
  const top = Math.max(...subjects.map((s) => s.total_seconds));

  if (subjects.length === 0) {
    return (
      <div className="mt-3">
        <EmptyState
          title="No subjects yet"
          action={
            <Link to="/subjects" className={BTN_QUIET}>
              Go to Subjects
            </Link>
          }
        >
          Add a subject to see how your time splits.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className={`mt-3 p-4 ${SHEET}`}>
      <h3 className={`${HEADING} text-base`}>Subject balance</h3>
      <p className="mt-1 text-[13px] font-[550] text-ink-3">
        Each bar is compared with your most-studied subject
      </p>
      <ul className="mt-3.5 flex flex-col gap-3.5">
        {subjects.map((s) => (
          <li key={s.subject_id}>
            <div className="mb-1.75 flex items-start justify-between gap-3 text-sm">
              <span className="min-w-0 font-bold break-words">{s.subject_name}</span>
              {s.total_seconds === 0 ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-dashed border-current px-2 py-0.75 text-xs font-bold whitespace-nowrap text-ink-3">
                  <CircleDashedIcon aria-hidden className="size-3.25" />
                  Not studied
                </span>
              ) : (
                <span className="shrink-0 font-semibold text-ink-2">
                  {formatDuration(s.total_seconds)}
                </span>
              )}
            </div>
            {s.total_seconds === 0 ? (
              <div className="h-2.5 rounded-[3px] border-[1.5px] border-dashed border-ink-3" />
            ) : (
              <div
                className="h-2.5 rounded-[3px] bg-ink-2"
                style={{ width: `${(s.total_seconds / top) * 100}%` }}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
