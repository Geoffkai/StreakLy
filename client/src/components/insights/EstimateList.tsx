import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiFetch, cachedGet } from "../../lib/api";
import type { Json, SubjectsResponse, TopicProgressResponse } from "../../../../server/src/contract/api";
import { formatDuration } from "../../lib/dates";
import { lastCount, saveCount } from "../../lib/listCount";
import { BTN_QUIET, FADE_IN, HEADING, SHEET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import { subjectDot } from "../ui/subjectColor";
import { BarLegend, ProgressBar, estimateStatus } from "../topics/TopicProgress";
import LoadError from "./LoadError";

type TopicProgress = Json<TopicProgressResponse>["topics"][number];

// one row per subject: its topics' estimates and actual time added up
type SubjectGroup = { id: string; name: string; estimated: number; actual: number };

type SubjectRow = Json<SubjectsResponse>["subjects"][number];

function hasActive(subjects: SubjectRow[]) {
  return subjects.some((s) => !s.is_archived);
}

/** Each subject's topic estimates against the time spent. Hidden when there are no subjects at all. */
export default function EstimateList({ refreshKey }: { refreshKey: number }) {
  const cachedTopics = cachedGet<Json<TopicProgressResponse>>("/progress/topics");
  const cachedSubjects = cachedGet<Json<SubjectsResponse>>("/subjects");
  const cached = cachedTopics && cachedSubjects;
  const [topics, setTopics] = useState<TopicProgress[] | null>(cached ? cachedTopics.topics : null);
  const [hasSubjects, setHasSubjects] = useState(cached ? hasActive(cachedSubjects.subjects) : false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        // subjects too: with none at all, This week's "No subjects yet" is the one empty state
        const [data, subjectData] = await Promise.all([
          apiFetch<Json<TopicProgressResponse>>("/progress/topics"),
          apiFetch<Json<SubjectsResponse>>("/subjects"),
        ]);
        if (ignore) return;
        setTopics(data.topics);
        setHasSubjects(hasActive(subjectData.subjects));
        // one row per subject
        saveCount(
          "estimates",
          new Set(data.topics.map((t) => t.subject_id)).size,
        );
        setError("");
      } catch (error) {
        if (ignore) return;
        setError(
          error instanceof Error ? error.message : "Could not load your topics",
        );
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [refreshKey, attempt]);

  // the server sorts by subject name, so a new group starts whenever the subject changes
  const groups: SubjectGroup[] = [];
  for (const topic of topics ?? []) {
    let last = groups[groups.length - 1];
    if (!last || last.id !== topic.subject_id) {
      last = { id: topic.subject_id, name: topic.subject_name, estimated: 0, actual: 0 };
      groups.push(last);
    }
    last.estimated += Math.round(topic.estimated_hours * 3600);
    last.actual += topic.actual_seconds;
  }

  if (!error && topics?.length === 0 && !hasSubjects) return null;

  return (
    <section aria-labelledby="estimate-h" className="mt-7 desk:mt-0">
      <h2 id="estimate-h" className={`${HEADING} text-[18px] desk:text-xl`}>
        Estimated vs actual
      </h2>
      {(groups.length > 0 || (topics === null && !error)) && (
        <div className="mt-1.5">
          <BarLegend />
        </div>
      )}

      {error ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      ) : topics === null ? (
        <SkeletonRegion className={`mt-3 space-y-4 ${SHEET} p-4`}>
          {Array.from({ length: lastCount("estimates", 4) }, (_, i) => (
            <div key={i}>
              <div className="flex min-h-11 items-center justify-between gap-3 text-sm">
                <SkeletonLine className="w-28" />
                <SkeletonLine className="w-24" />
              </div>
              <Skeleton className="h-2.5 rounded-[3px]" />
            </div>
          ))}
        </SkeletonRegion>
      ) : topics.length === 0 ? (
        <div className={`mt-3 ${FADE_IN}`}>
          <EmptyState
            title="No topics yet"
            action={
              <Link to="/subjects" className={BTN_QUIET}>
                Go to Subjects
              </Link>
            }
          >
            Add topics with an estimate in Subjects to compare them here.
          </EmptyState>
        </div>
      ) : (
        <ul className={`mt-3 space-y-4 ${SHEET} p-4 ${FADE_IN}`}>
          {groups.map((group) => (
            <EstimateRow key={group.id} group={group} />
          ))}
        </ul>
      )}
    </section>
  );
}

function EstimateRow({ group }: { group: SubjectGroup }) {
  const isOver = estimateStatus(group.estimated, group.actual) === "over";

  return (
    <li>
      {/* the whole line opens the subject; min-h-11 keeps it a full touch target */}
      <Link
        to={`/subjects/${group.id}`}
        className="group flex min-h-11 items-center justify-between gap-3 text-sm"
      >
        <span className="flex min-w-0 items-start gap-2">
          <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${subjectDot(group.id)}`} />
          <span className="min-w-0 font-bold break-words group-hover:underline">{group.name}</span>
        </span>
        <span className="shrink-0 text-right font-semibold text-ink-2">
          {formatDuration(group.actual)} of {formatDuration(group.estimated)}
          {isOver && <span className="font-bold text-ink"> · over</span>}
        </span>
      </Link>
      <ProgressBar estimatedSeconds={group.estimated} actualSeconds={group.actual} />
    </li>
  );
}
