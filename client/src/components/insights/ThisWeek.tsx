import { Link } from "react-router";
import { CircleDashedIcon } from "@phosphor-icons/react";
import { formatDuration, toLocalDate } from "../../lib/dates";
import { lastCount } from "../../lib/listCount";
import { BTN_QUIET, FADE_IN, HEADING, SHEET, STALE } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import { subjectDot } from "../ui/subjectColor";
import LoadError from "./LoadError";
import WeekStats, { WeekStatsSkeleton } from "./WeekStats";
import { useWeekReport, type SubjectTotal } from "./useWeekReport";
import { startOfWeek } from "./weekDates";

// Analytics tab: this week's totals and how the time splits across subjects
export default function ThisWeek({ refreshKey }: { refreshKey: number }) {
  const from = toLocalDate(startOfWeek(new Date()));
  const { report, week, refreshing, error, retry } = useWeekReport(from, refreshKey);

  return (
    <section aria-labelledby="this-week-h">
      <h2 id="this-week-h" className={`${HEADING} text-[18px] desk:text-xl`}>
        This week
      </h2>
      {error ? (
        <LoadError message={error} onRetry={retry} />
      ) : report === null ? (
        // the one spoken "Loading" for the Insights page
        <SkeletonRegion label="insights">
          <WeekStatsSkeleton />
          <BalanceSkeleton />
        </SkeletonRegion>
      ) : (
        // dims only when "this week" rolls over under an open page
        <div aria-busy={refreshing || undefined} className={`${FADE_IN} ${refreshing ? STALE : ""}`}>
          {/* a new user (no subjects, no sessions) gets only the empty state below, not a card of zeros */}
          {(report.subjects.length > 0 || report.session_count > 0) && (
            <WeekStats report={report} week={week} />
          )}
          <SubjectBalance subjects={report.subjects} />
        </div>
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
            <div className="flex items-start justify-between gap-3 text-sm">
              {/* the dot matches this subject on every screen; the name is always there, so colour is never the only cue */}
              <span className="flex min-w-0 items-start gap-2">
                <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${subjectDot(s.subject_id)}`} />
                <span className="min-w-0 font-bold break-words">{s.subject_name}</span>
              </span>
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
            {/* no bar for 0: the "Not studied" chip already says it */}
            {s.total_seconds > 0 && (
              // ember = time studied, as in every bar legend; the dot by the name carries the subject, the time is written beside it
              <div className="mt-1.75 h-2.5 rounded-[3px] bg-line">
                <div
                  className="h-full min-w-1 rounded-[3px] bg-ember"
                  style={{ width: `${(s.total_seconds / top) * 100}%` }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BalanceSkeleton() {
  return (
    <div className={`mt-3 p-4 ${SHEET}`}>
      <h3 className={`${HEADING} text-base`}>Subject balance</h3>
      <p className="mt-1 text-[13px] font-[550] text-ink-3">
        Each bar is compared with your most-studied subject
      </p>
      <div className="mt-3.5 flex flex-col gap-3.5">
        {Array.from({ length: lastCount("balance", 4) }, (_, i) => (
          <div key={i}>
            <div className="flex items-start justify-between gap-3 text-sm">
              <SkeletonLine className="w-28" />
              <SkeletonLine className="w-12" />
            </div>
            <Skeleton className="mt-1.75 h-2.5 rounded-[3px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
