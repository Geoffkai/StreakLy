import { useEffect, useState } from "react";
import { apiFetch, cachedGet } from "../../lib/api";
import { formatDuration } from "../../lib/dates";
import { lastCount, saveCount } from "../../lib/listCount";
import { FADE_IN, INPUT, SHEET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import { StatusTag, estimateStatus } from "../topics/TopicProgress";
import LoadError from "./LoadError";

type TrendTopic = {
  topic_id: string;
  topic_name: string;
  created_at: string;
  estimated_seconds: number;
  actual_seconds: number;
  is_archived: boolean;
};

type TrendSubject = {
  subject_id: string;
  subject_name: string;
  topics: TrendTopic[]; // oldest first: that order is the "over time" axis
};

function ratio(topic: TrendTopic) {
  return topic.actual_seconds / topic.estimated_seconds;
}

// how far off the estimate a topic was, over or under, so 0.5× and 1.5× don't cancel out
function distance(topic: TrendTopic) {
  return Math.abs(ratio(topic) - 1);
}

function averageDistance(topics: TrendTopic[]) {
  return topics.reduce((sum, t) => sum + distance(t), 0) / topics.length;
}

function times(value: number) {
  return value < 0.1 ? "under 0.1×" : `${value.toFixed(1)}×`;
}

function percentOff(value: number) {
  return `${Math.round(value * 100)}% off`;
}

// compares how far off the older half of the finished topics was with the newer half; with an odd count the middle one sits out
function summary(topics: TrendTopic[]) {
  // a topic still short of its estimate isn't done yet, so only archived or reached ones count
  const finished = topics.filter(
    (t) =>
      t.is_archived ||
      estimateStatus(t.estimated_seconds, t.actual_seconds) !== "in-progress",
  );
  if (finished.length === 0) {
    return "Your topics are still in progress. Check back after you finish one.";
  }
  if (finished.length === 1) {
    return `One topic so far: ${percentOff(distance(finished[0]))} its estimate.`;
  }
  const half = Math.floor(finished.length / 2);
  const older = averageDistance(finished.slice(0, half));
  const newer = averageDistance(finished.slice(-half));
  const now = percentOff(newer);
  const was = `${Math.round(older * 100)}%`;
  const change = older - newer;
  if (change >= 0.1)
    return `Your newer topics are ${now} your estimates, down from ${was}.`;
  if (change <= -0.1)
    return `Your newer topics are ${now} your estimates, up from ${was}.`;
  return `About the same as before: ${now}, was ${was}.`;
}

const TREND_PATH = "/reports/estimation-trend";

// until one is picked, the trend shows the subject with the most studied topics
function busiestOf(subjects: TrendSubject[]) {
  return subjects.reduce<TrendSubject | undefined>(
    (best, s) => (!best || s.topics.length > best.topics.length ? s : best),
    undefined,
  );
}

/** Report: whether one subject's estimates got closer to the real time, topic by topic in the order they were made. */
export default function EstimationTrend({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const [subjects, setSubjects] = useState<TrendSubject[] | null>(
    () => cachedGet<{ subjects: TrendSubject[] }>(TREND_PATH)?.subjects ?? null,
  );
  const [subjectId, setSubjectId] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const data = await apiFetch(TREND_PATH);
        if (ignore) return;
        setSubjects(data.subjects);
        saveCount("trend", busiestOf(data.subjects)?.topics.length ?? 0);
        setError("");
      } catch (error) {
        if (ignore) return;
        setError(
          error instanceof Error ? error.message : "Could not load the trend",
        );
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [refreshKey, attempt]);

  const busiest = busiestOf(subjects ?? []);
  const subject = subjects?.find((s) => s.subject_id === subjectId) ?? busiest;

  // the axis runs to at least 2× so the 1× line sits mid-way or further left
  const maxRatio = Math.max(
    2,
    Math.ceil(Math.max(...(subject?.topics ?? []).map(ratio), 0)),
  );
  const onePosition = `${100 / maxRatio}%`;

  return (
    <section aria-labelledby="trend-h">
      {/* the selected "Estimation trend" chip already says it on screen; screen readers still get a labelled section */}
      {/* desk hides the chips and shows both reports, so the heading becomes visible there */}
      <h2 id="trend-h" className="sr-only desk:not-sr-only desk:font-display desk:text-xl desk:font-[750] desk:tracking-[-0.02em]">
        Estimation trend
      </h2>
      <p className="mt-1 text-[13px] font-[550] text-ink-3">
        How long each topic took compared with your estimate, oldest first. The
        dashed mark in each bar is your estimate (1×).
      </p>

      {error ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      ) : subjects === null ? (
        <TrendSkeleton />
      ) : !subject ? (
        <div className={`mt-3 ${FADE_IN}`}>
          <EmptyState title="No trend yet">
            Study a few topics to see how your estimates change.
          </EmptyState>
        </div>
      ) : (
        <div className={FADE_IN}>
          <div className="mt-3">
            <label
              htmlFor="trend-subject"
              className="mb-1 block text-[13px] font-bold text-ink-2"
            >
              Subject
            </label>
            <select
              id="trend-subject"
              value={subject.subject_id}
              onChange={(e) => setSubjectId(e.target.value)}
              className={`${INPUT} cursor-pointer desk:max-w-xs`}
            >
              {subjects.map((s) => (
                <option key={s.subject_id} value={s.subject_id}>
                  {s.subject_name}
                </option>
              ))}
            </select>
          </div>

          <p
            aria-live="polite"
            className="mt-3 text-[15px] font-semibold text-ink"
          >
            {summary(subject.topics)}
          </p>

          <div className={`mt-3 px-4 pt-3 pb-1 ${SHEET}`}>
            {/* scale labels for the bars below; the text in each row says the same thing */}
            <div aria-hidden className="relative h-5 text-xs font-bold">
              <span
                className="absolute -translate-x-1/2 whitespace-nowrap text-indigo"
                style={{ left: onePosition }}
              >
                1×
              </span>
              <span className="absolute right-0 text-ink-3">{maxRatio}×</span>
            </div>

            <ol
              aria-label="Topics, oldest first"
              className="divide-y divide-line"
            >
              {subject.topics.map((topic) => (
                <li key={topic.topic_id} className="py-3">
                  <p className="min-w-0 font-bold break-words">
                    {topic.topic_name}
                  </p>
                  <div className="mt-0.5 mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="text-[13px] font-[550] text-ink-3">
                      Est {formatDuration(topic.estimated_seconds)} · Actual{" "}
                      {formatDuration(topic.actual_seconds)} ·{" "}
                      {times(ratio(topic))}
                    </span>
                    <StatusTag
                      estimatedSeconds={topic.estimated_seconds}
                      actualSeconds={topic.actual_seconds}
                    />
                  </div>
                  <div
                    aria-hidden
                    className="relative h-2.5 rounded-[3px] bg-line"
                  >
                    <span
                      className="absolute inset-y-0 left-0 min-w-1 rounded-[3px] bg-ember"
                      style={{ width: `${(ratio(topic) / maxRatio) * 100}%` }}
                    />
                    {/* the tick in every row lines up into one dashed "on estimate" line; the sheet halo keeps it visible over the bar */}
                    <span
                      className="absolute -inset-y-1.5 -ml-px border-l-2 border-dashed border-indigo bg-sheet shadow-[0_0_0_2px_var(--color-sheet)]"
                      style={{ left: onePosition }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}

function TrendSkeleton() {
  return (
    <SkeletonRegion>
      <div className="mt-3">
        <span className="mb-1 block text-[13px] font-bold text-ink-2">Subject</span>
        <Skeleton className="h-12 w-full rounded-xl desk:max-w-xs" />
      </div>
      {/* the summary is two lines on a phone, one from 640px */}
      <div className="mt-3 text-[15px]">
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-1/2 sm:hidden" />
      </div>
      <div className={`mt-3 px-4 pt-3 pb-1 ${SHEET}`}>
        <div className="flex h-5 items-center justify-end text-xs">
          <SkeletonLine className="w-5" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: lastCount("trend", 4) }, (_, i) => (
            <div key={i} className="py-3">
              <SkeletonLine className="w-36 max-w-full" />
              <div className="mt-0.5 mb-2.5 flex items-center justify-between gap-x-3">
                <SkeletonLine className="w-44 min-w-0 text-[13px]" />
                <Skeleton className="h-5.5 w-20 shrink-0 rounded-[7px]" />
              </div>
              <Skeleton className="h-2.5 rounded-[3px]" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
}
