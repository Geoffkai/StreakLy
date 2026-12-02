import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { apiFetch } from "../lib/api";
import { formatDuration } from "../lib/dates";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArchiveIcon,
  CaretDownIcon,
  CaretLeftIcon,
} from "@phosphor-icons/react";
import EstimateFields from "../components/topics/EstimateFields";
import {
  ProgressBar,
  BarLegend,
  StatusTag,
} from "../components/topics/TopicProgress";
import EmptyState from "../components/ui/EmptyState";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  HEADING,
  ICON_BTN,
  INPUT,
  PAGE_TITLE,
  SHEET,
} from "../components/ui/classes";
import { subjectDot } from "../components/ui/subjectColor";

type Subject = { id: string; name: string; is_archived: boolean };
type Topic = {
  id: string;
  subject_id: string;
  name: string;
  estimated_hours: number;
  is_archived: boolean;
};
type TopicProgress = { topic_id: string; actual_seconds: number };

// the API stores decimal hours: 1h 30m -> 1.5 (numeric(5,2), so 2 decimals)
function toHours(hours: string, minutes: string) {
  return Math.round((Number(hours) + Number(minutes) / 60) * 100) / 100;
}

// "" when the estimate is fine, otherwise the message to show
function hoursProblem(value: number) {
  if (value <= 0) return "Estimated time must be more than 0m.";
  if (value > 999.99) return "Estimated time can be 999h 59m at most.";
  return "";
}

// the desk rail links between subjects in place, so a fresh mount per subject drops the last one's
// open forms, focus targets and undo note
export default function SubjectTopics() {
  const { id } = useParams();
  return <SubjectTopicsPage key={id} />;
}

function SubjectTopicsPage() {
  const { id } = useParams();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]); // active subjects, for the desk rail
  const [topics, setTopics] = useState<Topic[]>([]);
  const [progress, setProgress] = useState<TopicProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const [error, setError] = useState(""); // archive / unarchive failures

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [addError, setAddError] = useState("");
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editMinutes, setEditMinutes] = useState("");
  const [editError, setEditError] = useState("");

  const [focusId, setFocusId] = useState<string | null>(null); // row whose edit button takes focus when it (re)appears
  const [lastArchived, setLastArchived] = useState<Topic | null>(null); // for "Archived X. Undo"
  const [editing, setEditing] = useState(false); // edit + archive buttons show only while editing
  const editToggleRef = useRef<HTMLButtonElement>(null);
  const focusToggleNext = useRef(false); // set when the toggle should take focus after the next render

  // runs after every render: the toggle may only mount once a restored topic is back in the list
  useEffect(() => {
    if (focusToggleNext.current) {
      focusToggleNext.current = false;
      editToggleRef.current?.focus();
    }
  });

  useEffect(() => {
    async function load() {
      try {
        // there's no GET /subjects/:id, so find it in the full list
        const data = await apiFetch("/subjects");
        const found: Subject | undefined = data.subjects.find(
          (s: Subject) => s.id === id,
        );
        if (!found) return;
        setSubject(found);
        setSubjects(data.subjects.filter((s: Subject) => !s.is_archived));

        const [topicData, progressData] = await Promise.all([
          apiFetch(`/topics?subjectId=${id}`),
          apiFetch("/progress/topics"),
        ]);
        setTopics(topicData.topics);
        setProgress(progressData.topics);
        setLoadError("");
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load topics",
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, attempt]);

  function retry() {
    setLoading(true);
    setAttempt(attempt + 1);
  }

  function actualSeconds(topicId: string) {
    return progress.find((p) => p.topic_id === topicId)?.actual_seconds ?? 0;
  }

  function toggleEditing() {
    setEditing(!editing);
    setEditingId(null); // leaving edit mode drops an open edit form
    setFocusId(null); // so entering edit mode doesn't pull focus to an old row
  }

  function replaceTopic(updated: Topic) {
    setTopics(topics.map((t) => (t.id === updated.id ? updated : t)));
  }

  function closeAdd() {
    setAdding(false);
    setName("");
    setHours("");
    setMinutes("");
    setAddError("");
    addButtonRef.current?.focus();
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError("");
    const estimated_hours = toHours(hours, minutes);
    const problem = hoursProblem(estimated_hours);
    if (problem) {
      setAddError(problem);
      return;
    }
    try {
      const data = await apiFetch("/topics", {
        method: "POST",
        body: JSON.stringify({ subject_id: id, name, estimated_hours }),
      });
      // newest first, same as the server's ORDER BY created_at DESC
      setTopics([data.topic, ...topics]);
      closeAdd();
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : "Could not add topic",
      );
    }
  }

  function startEdit(topic: Topic) {
    // split decimal hours back into whole hours and minutes (1.5 -> 1h 30m)
    const totalMinutes = Math.round(topic.estimated_hours * 60);
    setEditingId(topic.id);
    setEditName(topic.name);
    setEditHours(String(Math.floor(totalMinutes / 60)));
    setEditMinutes(String(totalMinutes % 60));
    setEditError("");
  }

  function closeEdit() {
    setFocusId(editingId);
    setEditingId(null);
    setEditError("");
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    setEditError("");
    const estimated_hours = toHours(editHours, editMinutes);
    const problem = hoursProblem(estimated_hours);
    if (problem) {
      setEditError(problem);
      return;
    }
    try {
      const data = await apiFetch(`/topics/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName, estimated_hours }),
      });
      replaceTopic(data.topic);
      closeEdit();
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : "Could not update the topic",
      );
    }
  }

  async function toggleArchived(topic: Topic) {
    setError("");
    try {
      const data = await apiFetch(`/topics/${topic.id}/archived`, {
        method: "PATCH",
        body: JSON.stringify({ is_archived: !topic.is_archived }),
      });
      replaceTopic(data.topic);
      if (topic.is_archived) {
        setLastArchived(null);
        // the button pressed (Undo / Unarchive) disappears: focus the row's edit button, or the toggle outside edit mode
        if (editing) setFocusId(topic.id);
        else focusToggleNext.current = true;
        // /progress/topics leaves out archived topics, so an unarchived one needs its time again
        const progressData = await apiFetch("/progress/topics");
        setProgress(progressData.topics);
      } else {
        setLastArchived(data.topic);
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not update the topic",
      );
    }
  }

  const active = topics.filter((t) => t.is_archived === false);
  const archived = topics.filter((t) => t.is_archived === true);
  const totalEstimated = active.reduce(
    (sum, t) => sum + t.estimated_hours * 3600,
    0,
  );
  const totalActual = active.reduce((sum, t) => sum + actualSeconds(t.id), 0);

  const backLink = (
    <Link
      to="/subjects"
      className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ember-ink hover:underline"
    >
      <CaretLeftIcon aria-hidden className="size-5" />
      Back to subjects
    </Link>
  );

  if (loading) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
        <title>Topics · StreakLy</title>
        <p className="text-[15px] font-medium text-ink-2">Loading…</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
        <title>Topics · StreakLy</title>
        <p role="alert" className={ALERT}>
          {loadError}
        </p>
        <button type="button" onClick={retry} className={`mt-3 ${BTN_QUIET}`}>
          Try again
        </button>
        <div>{backLink}</div>
      </main>
    );
  }

  if (!subject) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
        <title>Subject not found · StreakLy</title>
        <h1 className={PAGE_TITLE}>Subject not found</h1>
        <p className="mt-2 text-[15px] font-medium text-ink-2">
          It may have been removed, or the link is wrong.
        </p>
        {backLink}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:grid desk:grid-cols-12 desk:gap-x-6">
      <title>{`${subject.name} · StreakLy`}</title>
      {/* the rail only shows from 80rem: at 1024 the topic list needs the whole width or names break mid-word.
          It scrolls on its own when the list is taller than the window; the side padding keeps focus rings in view */}
      <nav
        aria-labelledby="subject-rail-label"
        className="hidden desk:sticky desk:top-10 desk:-mx-1.5 desk:max-h-[calc(100dvh-5rem)] desk:self-start desk:overflow-y-auto desk:px-1.5 desk:pb-1.5 desk:min-[80rem]:col-span-3 desk:min-[80rem]:block"
      >
        <p id="subject-rail-label" className="mb-2 px-3 text-[13px] font-bold text-ink-2">
          Your subjects
        </p>
        <ul className="flex flex-col gap-1">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                to={`/subjects/${s.id}`}
                aria-current={s.id === subject.id ? "page" : undefined}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-[650] text-ink-2 hover:bg-sheet hover:text-ink aria-[current=page]:bg-sheet aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:ring-1 aria-[current=page]:ring-line"
              >
                <span aria-hidden className={`size-2 shrink-0 rounded-full ${subjectDot(s.id)}`} />
                <span className="min-w-0 break-words">{s.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* display:contents on phone; on desk the page sits beside the rail (full width below 80rem, where the rail hides) */}
      <div className="contents desk:col-span-12 desk:block desk:min-[80rem]:col-span-9">
        {/* the title gets the whole width; "+ Topic" sits on the count line so it never squeezes a long name */}
        <header className="flex items-start gap-1.5">
          <Link
            to="/subjects"
            aria-label="Back to subjects"
            className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-xl text-ink transition hover:bg-sheet"
          >
            <CaretLeftIcon aria-hidden className="size-5" />
          </Link>
          <div className="min-w-0 flex-1 pt-1.5">
            <h1 className={PAGE_TITLE}>
              <span
                aria-hidden
                className={`mr-2.5 inline-block size-2.5 rounded-full align-middle ${subjectDot(subject.id)}`}
              />
              {subject.name}
            </h1>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="text-[13px] font-[550] text-ink-3">
                {active.length} {active.length === 1 ? "topic" : "topics"}
              </p>
              <button
                ref={addButtonRef}
                type="button"
                aria-label="Add topic"
                aria-expanded={adding}
                onClick={() => (adding ? closeAdd() : setAdding(true))}
                className={`shrink-0 ${BTN_QUIET}`}
              >
                <PlusIcon aria-hidden className="size-5" />
                Topic
              </button>
            </div>
          </div>
        </header>

        {/* Add */}
        {adding && (
          <form
            onSubmit={handleAdd}
            className={`mt-4 flex flex-col gap-4 p-4 ${SHEET}`}
          >
            <h2 className={`${HEADING} text-[18px]`}>Add topic</h2>
            <div>
              <label htmlFor="topic-name" className="text-sm font-bold">
                Topic name
              </label>
              <input
                type="text"
                id="topic-name"
                value={name}
                placeholder="e.g. Limits"
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
                className={`mt-1.5 ${INPUT}`}
              />
            </div>
            <EstimateFields
              idPrefix="new"
              hours={hours}
              minutes={minutes}
              onHoursChange={setHours}
              onMinutesChange={setMinutes}
            />
            {addError && (
              <p role="alert" className={ALERT}>
                {addError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="submit" className={BTN_PRIMARY}>
                Save
              </button>
              <button
                type="button"
                onClick={closeAdd}
                className={BTN_QUIET}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className={`mt-4 ${ALERT}`}>
            {error}
          </p>
        )}

        {/* always mounted so screen readers hear the change */}
        <div role="status">
          {lastArchived && (
            <div
              key={lastArchived.id}
              className={`mt-4 flex items-center gap-3 py-1.5 pr-1.5 pl-3.5 text-sm font-semibold ${SHEET}`}
            >
              <span className="min-w-0 flex-1 break-words">
                Archived {lastArchived.name}.
              </span>
              <button
                type="button"
                autoFocus
                onClick={() => toggleArchived(lastArchived)}
                className={BTN_QUIET}
              >
                Undo
              </button>
            </div>
          )}
        </div>

        {/* Estimated vs actual for the whole subject */}
        {active.length > 0 && (
          <section
            aria-label="Estimated vs actual"
            className={`mt-5 p-4 ${SHEET} desk:p-6`}
          >
            {/* two equal columns + a size that shrinks a little, so "100h 00m" still fits at 320px */}
            <div className="mb-3.5 grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px] border-[1.5px] border-dashed border-indigo bg-indigo-wash"
                  />
                  Estimated
                </p>
                <p
                  className={`${HEADING} text-[clamp(24px,7.5vw,28px)] leading-tight break-words desk:text-[56px]`}
                >
                  {formatDuration(totalEstimated)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px] bg-ember"
                  />
                  Actual
                </p>
                <p
                  className={`${HEADING} text-[clamp(24px,7.5vw,28px)] leading-tight break-words desk:text-[56px]`}
                >
                  {formatDuration(totalActual)}
                </p>
              </div>
            </div>
            <ProgressBar
              estimatedSeconds={totalEstimated}
              actualSeconds={totalActual}
            />
            <p className="mt-2.5 text-[13px] font-[550] text-ink-3">
              {Math.round((totalActual / totalEstimated) * 100)}% of your
              estimate studied so far
            </p>
          </section>
        )}

        {/* Empty state */}
        {active.length === 0 && !adding && (
          <div className="mt-5">
            <EmptyState
              title="No topics yet"
              action={
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className={BTN_PRIMARY}
                >
                  <PlusIcon aria-hidden className="size-5" />
                  Add topic
                </button>
              }
            >
              Add the topics this subject covers, each with a time estimate.
            </EmptyState>
          </div>
        )}

        {/* Active list */}
        {active.length > 0 && (
          <section aria-labelledby="topics-heading" className="mt-7 desk:mt-10">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 id="topics-heading" className={`${HEADING} min-w-0 text-[18px] desk:text-xl`}>
                Topics
              </h2>
              {/* on desk the legend sits by the heading; the copy under the list is hidden there.
                  Screen readers skip it: each row already reads its estimate and actual time */}
              <div aria-hidden className="hidden desk:ml-auto desk:block">
                <BarLegend />
              </div>
              <button
                ref={editToggleRef}
                type="button"
                onClick={toggleEditing}
                className="min-h-11 shrink-0 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
              >
                {editing ? "Done" : "Edit"}
              </button>
            </div>
            <ul className={SHEET}>
              {active.map((topic) => {
                const estimated = topic.estimated_hours * 3600;
                const actual = actualSeconds(topic.id);

                return editingId === topic.id ? (
                  <li
                    key={topic.id}
                    className="border-line p-3.5 not-first:border-t"
                  >
                    <form onSubmit={handleEdit} className="flex flex-col gap-4">
                      <div>
                        <label htmlFor="edit-name" className="text-sm font-bold">
                          Topic name
                        </label>
                        <input
                          type="text"
                          id="edit-name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                          autoFocus
                          className={`mt-1.5 ${INPUT}`}
                        />
                      </div>
                      <EstimateFields
                        idPrefix="edit"
                        hours={editHours}
                        minutes={editMinutes}
                        onHoursChange={setEditHours}
                        onMinutesChange={setEditMinutes}
                      />
                      {editError && (
                        <p role="alert" className={ALERT}>
                          {editError}
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button type="submit" className={BTN_PRIMARY}>
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={closeEdit}
                          className={BTN_QUIET}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </li>
                ) : (
                  <li
                    key={topic.id}
                    className="border-line px-4 pt-3.5 pb-4 not-first:border-t desk:grid desk:grid-cols-[minmax(13rem,1fr)_minmax(0,1.4fr)] desk:items-center desk:gap-x-8"
                  >
                    {/* name + status on one line, meta below, bar last (Ember Evolved .topic);
                        while editing the icons take the tag's place, pulled in so the row keeps its height */}
                    <div className="flex items-center gap-2 desk:flex-wrap">
                      {/* desk: a long name takes its own line and the tag drops below, instead of breaking mid-word */}
                      <span className="min-w-0 flex-1 text-base font-bold break-words desk:basis-auto">
                        {topic.name}
                      </span>
                      {editing ? (
                        <div className="-my-2.5 -mr-2 flex shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${topic.name}`}
                            autoFocus={focusId === topic.id}
                            onClick={() => startEdit(topic)}
                            className={ICON_BTN}
                          >
                            <PencilSimpleIcon aria-hidden className="size-5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Archive ${topic.name}`}
                            onClick={() => toggleArchived(topic)}
                            className={ICON_BTN}
                          >
                            <ArchiveIcon aria-hidden className="size-5" />
                          </button>
                        </div>
                      ) : (
                        <span className="shrink-0">
                          <StatusTag
                            estimatedSeconds={estimated}
                            actualSeconds={actual}
                          />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 mb-2.5 text-[13px] font-[550] text-ink-3 desk:mb-0">
                      Est {formatDuration(estimated)} · Actual{" "}
                      {formatDuration(actual)}
                    </p>
                    <div className="contents desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:block">
                      <ProgressBar
                        estimatedSeconds={estimated}
                        actualSeconds={actual}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 desk:hidden">
              <BarLegend />
            </div>
          </section>
        )}

        {/* Archived */}
        {archived.length > 0 && (
          <details className="group mt-3.5">
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2.5 rounded-lg px-1 text-[15px] font-[650] text-ink-2 hover:text-ink">
              <ArchiveIcon aria-hidden className="size-5" />
              Archived topics ({archived.length})
              <CaretDownIcon
                aria-hidden
                className="ml-auto size-5 transition group-open:rotate-180"
              />
            </summary>
            <ul className="mt-1 flex flex-col gap-2">
              {archived.map((topic) => (
                <li
                  key={topic.id}
                  className="flex items-center gap-3 rounded-2xl border border-dashed border-line-2 py-2 pr-2 pl-4"
                >
                  <span className="min-w-0 flex-1 font-semibold break-words text-ink-3">
                    {topic.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleArchived(topic)}
                    className={`text-sm ${BTN_QUIET}`}
                  >
                    Unarchive
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </main>
  );
}
