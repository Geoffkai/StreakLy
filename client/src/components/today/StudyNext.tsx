import { useState } from "react";
import { Link } from "react-router";
import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { rankTopics } from "../../lib/priority";
import { ALERT, BTN_QUIET, HEADING, SHEET } from "../ui/classes";
import { subjectDot } from "../ui/subjectColor";
import type { PlanItem, Topic } from "./shared";

type Props = {
  topics: Topic[];
  plan: PlanItem[];
  today: string;
  nextUpId: string; // the Next up card's topic, tagged here so the two don't seem to disagree
  onAdd: (topicId: string) => Promise<void>;
  className?: string;
};

export default function StudyNext({ topics, plan, today, nextUpId, onAdd, className = "" }: Props) {
  const [error, setError] = useState("");
  const [added, setAdded] = useState(""); // read out: a button's new label alone may not be
  const top = rankTopics(topics, today).slice(0, 3);
  if (top.length === 0) return null;

  async function handleAdd({ topic_id, topic_name }: Topic) {
    setError("");
    setAdded("");
    try {
      await onAdd(topic_id);
      setAdded(`Added ${topic_name} to today's plan`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add the topic");
    }
  }

  return (
    <section className={`mt-7 ${className}`} aria-labelledby="study-next-heading">
      <h2 id="study-next-heading" className={`${HEADING} text-[18px]`}>
        Study priorities
      </h2>
      <p className="mb-2 text-[13px] font-medium text-ink-3">Only subjects with topics are ranked.</p>

      {/* no upcoming exam. older replies have no exam_date at all, hence == */}
      {topics.every((t) => t.exam_date == null || t.exam_date < today) && (
        <p className="mb-1 text-[13px] font-medium text-ink-2">
          <Link to="/subjects" className="inline-flex min-h-11 items-center font-bold text-ember-ink underline">
            Open a subject and set its exam date to improve this list.
          </Link>
        </p>
      )}

      {error && (
        <p role="alert" className={`mb-3 ${ALERT}`}>
          {error}
        </p>
      )}

      <ol className={`${SHEET} divide-y divide-line`}>
        {top.map(({ topic, reason }, i) => {
          const planned = plan.some((p) => p.topic_id === topic.topic_id);
          return (
            // wraps, so large text or a narrow phone drops the button to its own line
            <li key={topic.subject_id} className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
              {/* the list already says the position to screen readers */}
              <span aria-hidden className={`w-4 shrink-0 text-center text-ink-3 ${HEADING}`}>
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 basis-40">
                <b className="block text-[15.5px] leading-snug font-bold break-words">{topic.topic_name}</b>
                {topic.topic_id === nextUpId && (
                  <span className="my-0.5 inline-block rounded-[7px] bg-ember-wash px-2 py-0.5 text-[11px] font-bold text-ember-ink">
                    Next up
                  </span>
                )}
                <span className="block text-[13px] font-medium break-words text-ink-3">
                  <span
                    aria-hidden
                    className={`mr-1.5 inline-block size-2 rounded-full align-[0.05em] ${subjectDot(topic.subject_id)}`}
                  />
                  {topic.subject_name}
                </span>
                <span className="block text-[13px] font-medium break-words text-ink-2">{reason}</span>
              </div>
              {/* stays mounted once planned, so focus isn't lost */}
              <button
                type="button"
                aria-disabled={planned}
                aria-label={planned ? `In plan: ${topic.topic_name}` : `Add to plan: ${topic.topic_name}`}
                onClick={() => !planned && handleAdd(topic)}
                className={`${BTN_QUIET} ml-auto shrink-0 gap-1.5 px-3 text-sm aria-disabled:cursor-default aria-disabled:text-ink-2 aria-disabled:hover:border-line-2 aria-disabled:active:scale-100`}
              >
                {planned ? (
                  <CheckIcon aria-hidden className="size-4" />
                ) : (
                  <PlusIcon aria-hidden className="size-4" />
                )}
                {planned ? "In plan" : "Add to plan"}
              </button>
            </li>
          );
        })}
      </ol>

      {/* always mounted so screen readers hear the change */}
      <p role="status" className="sr-only">
        {added}
      </p>
    </section>
  );
}
