import React, { useRef, useState } from "react";
import { CheckIcon, PlayIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { formatDuration } from "../../lib/dates";
import EmptyState from "../ui/EmptyState";
import { ALERT, BTN_PRIMARY, BTN_QUIET, BTN_TINT, HEADING, ICON_BTN, SHEET } from "../ui/classes";
import { subjectDot } from "../ui/subjectColor";
import TopicSelect from "./TopicSelect";
import { Skeleton, SkeletonLine } from "../ui/Skeleton";
import { isDone, type PlanItem, type Topic } from "./shared";

type Props = {
  items: PlanItem[];
  topics: Topic[];
  studiedToday: (topicId: string) => number; // seconds logged today for a topic
  onAdd: (topicId: string) => Promise<void>;
  onRemove: (topicId: string) => Promise<void>;
  onStart: (topicId: string) => void;
  className?: string;
};

export default function PlanList({ items, topics, studiedToday, onAdd, onRemove, onStart, className = "" }: Props) {
  const [editing, setEditing] = useState(false);
  const [addId, setAddId] = useState("");
  const [error, setError] = useState("");
  // topics with an add or remove still on its way, so the same topic can't race itself
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const headingRef = useRef<HTMLHeadingElement>(null);

  function markPending(topicId: string, busy: boolean) {
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(topicId);
      else next.delete(topicId);
      return next;
    });
  }

  // the row shows at once (onAdd is optimistic); a failed add puts the choice back
  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addId || pending.has(addId)) return;
    const topicId = addId;
    setError("");
    setAddId("");
    markPending(topicId, true);
    try {
      await onAdd(topicId);
    } catch (error) {
      setAddId((current) => current || topicId);
      setError(error instanceof Error ? error.message : "Could not add the topic");
    } finally {
      markPending(topicId, false);
    }
  }

  async function handleRemove(topicId: string) {
    if (pending.has(topicId)) return;
    setError("");
    markPending(topicId, true);
    const removing = onRemove(topicId);
    headingRef.current?.focus(); // the row goes at once and takes focus with it
    try {
      await removing;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not remove the topic");
    } finally {
      markPending(topicId, false);
    }
  }

  const addable = topics.filter((t) => !items.some((i) => i.topic_id === t.topic_id));
  const plannedSeconds = items.reduce((sum, i) => sum + i.estimated_hours * 3600, 0);
  const doneSeconds = items.reduce((sum, i) => sum + studiedToday(i.topic_id), 0);

  return (
    <section className={`mt-7 ${className}`} aria-labelledby="plan-heading">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="plan-heading" ref={headingRef} tabIndex={-1} className={`${HEADING} min-w-0 text-[18px]`}>
          Today's plan
        </h2>
        {(items.length > 0 || editing) && (
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="min-h-11 shrink-0 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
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
          {/* plain progress (Brand & UI): a slim ember fill on a line track; the text says the numbers */}
          {plannedSeconds > 0 && (
            <div className="mb-3">
              <p className="text-[13px] font-medium text-ink-2">
                {formatDuration(doneSeconds)} done of {formatDuration(plannedSeconds)} planned
              </p>
              <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                {/* no fill at 0m: even a 0% rounded fill can leave an ember sliver */}
                {doneSeconds > 0 && (
                  <div
                    className="h-full rounded-full bg-ember"
                    style={{ width: `${Math.min(100, (doneSeconds / plannedSeconds) * 100)}%` }}
                  />
                )}
              </div>
            </div>
          )}

          <ul className={`${SHEET} divide-y divide-line`}>
            {items.map((item) => {
              const estimate = item.estimated_hours * 3600;
              const studied = studiedToday(item.topic_id);
              const done = isDone(studied, estimate);
              return (
                <li key={item.topic_id} className="flex min-h-16 items-center gap-3 px-4 py-3">
                  {/* status square (streak-grid motif), not a checkbox: a soft solid fill when not done so it
                      doesn't invite tapping, sage + check when done; the "Done" word says it in text */}
                  <span
                    aria-hidden
                    className={`grid size-6.5 shrink-0 place-items-center rounded-[25%] ${
                      done ? "bg-sage text-sheet" : "bg-line-2"
                    }`}
                  >
                    {done && <CheckIcon className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[15.5px] leading-snug font-bold break-words">{item.topic_name}</b>
                    <span className="block text-[13px] font-medium break-words text-ink-3">
                      <span
                        aria-hidden
                        className={`mr-1.5 inline-block size-2 rounded-full align-[0.05em] ${subjectDot(item.subject_id)}`}
                      />
                      {/* one format for every row, "0m of 3h 00m" before the first session */}
                      {item.subject_name} · {formatDuration(studied)} of {formatDuration(estimate)}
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
                    <span className="shrink-0 text-[13px] font-bold text-sage">Done</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Start ${item.topic_name}`}
                      onClick={() => onStart(item.topic_id)}
                      className={BTN_TINT}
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
          <form onSubmit={handleAdd} className="mt-3 flex min-w-0 items-end gap-2">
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
              aria-disabled={!addId || pending.has(addId)}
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

// the plan's boxes: heading row, then the last visit's row count, or an empty-state-sized box when it had none
export function PlanListSkeleton({ count }: { count: number }) {
  return (
    <div className="mt-7">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className={`${HEADING} min-w-0 text-[18px]`}>Today's plan</h2>
        {count > 0 && <span className="min-h-11 w-20 shrink-0" />}
      </div>

      {count === 0 ? (
        <div className="flex flex-col items-center rounded-[20px] border-[1.5px] border-dashed border-line-2 px-6 py-10">
          <div className="flex gap-1.5">
            <Skeleton className="size-5 rounded-[25%]" />
            <Skeleton className="size-5 rounded-[25%]" />
            <Skeleton className="size-5 rounded-[25%]" />
          </div>
          <SkeletonLine className={`mt-4 w-48 max-w-full text-xl ${HEADING}`} />
          <div className="mt-1.5 flex w-full max-w-[32ch] flex-col items-center text-[15px]">
            <SkeletonLine className="w-full" />
            <SkeletonLine className="w-1/2" />
          </div>
          <Skeleton className="mt-5 h-11 w-32 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mb-3">
            <SkeletonLine className="w-48 text-[13px]" />
            <Skeleton className="mt-2 h-1.5 rounded-full" />
          </div>
          <ul className={`${SHEET} divide-y divide-line`}>
            {Array.from({ length: count }, (_, i) => (
              <li key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
                <Skeleton className="size-6.5 shrink-0 rounded-[25%]" />
                <div className="min-w-0 flex-1">
                  <SkeletonLine className="w-36 max-w-full text-[15.5px] leading-snug" />
                  <SkeletonLine className="w-44 max-w-full text-[13px]" />
                </div>
                <Skeleton className="size-11 shrink-0 rounded-full" />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
