import React, { useRef, useState } from "react";
import { CheckIcon, PlayIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { formatDuration } from "../../lib/dates";
import EmptyState from "../ui/EmptyState";
import { ALERT, BTN_PRIMARY, BTN_QUIET, HEADING, ICON_BTN } from "../ui/classes";
import TopicSelect from "./TopicSelect";
import { isDone, type PlanItem, type Topic } from "./shared";

type Props = {
  items: PlanItem[];
  topics: Topic[];
  studiedToday: (topicId: string) => number; // seconds logged today for a topic
  onAdd: (topicId: string) => Promise<void>;
  onRemove: (topicId: string) => Promise<void>;
  onStart: (topicId: string) => void;
};

export default function PlanList({ items, topics, studiedToday, onAdd, onRemove, onStart }: Props) {
  const [editing, setEditing] = useState(false);
  const [addId, setAddId] = useState("");
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addId) return;
    setError("");
    try {
      await onAdd(addId);
      setAddId("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add the topic");
    }
  }

  async function handleRemove(topicId: string) {
    setError("");
    try {
      await onRemove(topicId);
      headingRef.current?.focus(); // the removed row took focus with it
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not remove the topic");
    }
  }

  const addable = topics.filter((t) => !items.some((i) => i.topic_id === t.topic_id));
  const plannedSeconds = items.reduce((sum, i) => sum + i.estimated_hours * 3600, 0);
  const doneSeconds = items.reduce((sum, i) => sum + studiedToday(i.topic_id), 0);
  const donePercent = plannedSeconds > 0 ? Math.min(100, (doneSeconds / plannedSeconds) * 100) : 0;

  return (
    <section className="mt-6" aria-labelledby="plan-heading">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 id="plan-heading" ref={headingRef} tabIndex={-1} className={`${HEADING} text-lg`}>
          Today's plan
        </h2>
        {(items.length > 0 || editing) && (
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="min-h-11 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
          >
            {editing ? "Done editing" : "Edit plan"}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className={`mb-3 ${ALERT}`}>
          {error}
        </p>
      )}

      {items.length === 0 && !editing && (
        <EmptyState
          title="No plan yet for today"
          action={
            <button type="button" onClick={() => setEditing(true)} className={BTN_QUIET}>
              <PlusIcon aria-hidden className="size-5" />
              Plan today
            </button>
          }
        >
          Pick the topics you want to study today.
        </EmptyState>
      )}

      {items.length > 0 && (
        <>
          {/* dashed outline = the estimate, solid fill = time studied today */}
          <div
            role="img"
            aria-label={`${formatDuration(doneSeconds)} done of ${formatDuration(plannedSeconds)} planned`}
            className="relative h-2.5"
          >
            <span className="absolute inset-0 rounded-[3px] border-[1.5px] border-dashed border-indigo" />
            <span
              className="absolute inset-y-0 left-0 rounded-[3px] bg-ink-2"
              style={{ width: `${donePercent}%` }}
            />
          </div>
          <p className="mt-2 mb-3 text-[13px] font-medium text-ink-2">
            {formatDuration(doneSeconds)} done of {formatDuration(plannedSeconds)} planned
          </p>

          <ul className="divide-y divide-line rounded-[20px] border border-line bg-sheet">
            {items.map((item) => {
              const estimate = item.estimated_hours * 3600;
              const studied = studiedToday(item.topic_id);
              const done = isDone(studied, estimate);
              return (
                <li key={item.topic_id} className="flex min-h-16 items-center gap-3 px-3.5 py-3">
                  <span
                    aria-hidden
                    className={`grid size-6.5 shrink-0 place-items-center rounded-lg ${
                      done ? "bg-sage text-sheet" : "border-[1.5px] border-dashed border-line-2"
                    }`}
                  >
                    {done && <CheckIcon className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[15.5px] font-bold break-words">{item.topic_name}</b>
                    <span className="text-[13px] font-medium text-ink-3">
                      {item.subject_name} ·{" "}
                      {studied > 0
                        ? `${formatDuration(studied)} of ${formatDuration(estimate)}`
                        : `Est ${formatDuration(estimate)}`}
                    </span>
                  </div>
                  {editing ? (
                    <button
                      type="button"
                      aria-label={`Remove ${item.topic_name} from today's plan`}
                      onClick={() => handleRemove(item.topic_id)}
                      className={`${ICON_BTN} border border-line bg-sheet`}
                    >
                      <XIcon aria-hidden className="size-5" />
                    </button>
                  ) : done ? (
                    <span className="text-[13px] font-bold text-sage">Done</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Start ${item.topic_name}`}
                      onClick={() => onStart(item.topic_id)}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-sheet text-ember-ink transition hover:bg-paper"
                    >
                      <PlayIcon aria-hidden className="size-5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {editing &&
        (addable.length > 0 ? (
          <form onSubmit={handleAdd} className="mt-3 flex items-end gap-2">
            <TopicSelect
              id="plan-add"
              label="Add a topic to today's plan"
              topics={addable}
              value={addId}
              onChange={setAddId}
              autoFocus
            />
            {/* aria-disabled, not disabled: the button keeps focus after an add clears the choice */}
            <button
              type="submit"
              aria-disabled={!addId}
              className={`${BTN_PRIMARY} shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
            >
              <PlusIcon aria-hidden className="size-5" />
              Add
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm font-medium text-ink-2">
            Every active topic is already in today's plan.
          </p>
        ))}
    </section>
  );
}
