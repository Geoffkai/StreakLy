import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiFetch } from "../../lib/api";
import { formatDuration } from "../../lib/dates";
import { BTN_QUIET, HEADING, SHEET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { BarLegend, ProgressBar, StatusTag } from "../topics/TopicProgress";
import LoadError from "./LoadError";

type TopicProgress = {
  topic_id: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  estimated_hours: number;
  actual_seconds: number;
};

type SubjectGroup = { id: string; name: string; topics: TopicProgress[] };

export default function EstimateList({ refreshKey }: { refreshKey: number }) {
  const [topics, setTopics] = useState<TopicProgress[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch("/progress/topics");
        setTopics(data.topics);
        setError("");
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Could not load your topics",
        );
      }
    }
    load();
  }, [refreshKey, attempt]);

  // the server sorts by subject name, so a new group starts whenever the subject changes
  const groups: SubjectGroup[] = [];
  for (const topic of topics ?? []) {
    const last = groups[groups.length - 1];
    if (last && last.id === topic.subject_id) {
      last.topics.push(topic);
    } else {
      groups.push({
        id: topic.subject_id,
        name: topic.subject_name,
        topics: [topic],
      });
    }
  }

  return (
    <section aria-labelledby="estimate-h" className="mt-8">
      <h2 id="estimate-h" className={`${HEADING} text-[17px]`}>
        Estimated vs actual
      </h2>
      <div className="mt-1.5">
        <BarLegend />
      </div>

      {error ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      ) : topics === null ? (
        <p className="mt-3 text-sm text-ink-3">Loading…</p>
      ) : topics.length === 0 ? (
        <div className="mt-3">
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
        groups.map((group) => (
          <div key={group.id} className={`mt-3 ${SHEET}`}>
            <h3 className={`${HEADING} px-4 pt-4 text-base break-words`}>
              {group.name}
            </h3>
            <ul className="divide-y divide-line">
              {group.topics.map((topic) => (
                <EstimateRow key={topic.topic_id} topic={topic} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function EstimateRow({ topic }: { topic: TopicProgress }) {
  const estimated = Math.round(topic.estimated_hours * 3600);
  const actual = topic.actual_seconds;

  return (
    <li className="px-4 pt-3.5 pb-4">
      <p className="min-w-0 font-bold break-words">{topic.topic_name}</p>
      {/* the tag sits on the numbers line so long names keep the full width */}
      <div className="mt-0.5 mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-[13px] font-[550] text-ink-3">
          Est {formatDuration(estimated)} · Actual {formatDuration(actual)}
        </span>
        <StatusTag estimatedSeconds={estimated} actualSeconds={actual} />
      </div>
      <ProgressBar estimatedSeconds={estimated} actualSeconds={actual} />
    </li>
  );
}
