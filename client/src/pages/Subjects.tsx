import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { apiFetch, cachedGet } from "../lib/api";
import type { ImportSubjectsResponse, Json, SubjectResponse, SubjectsResponse, TopicProgressResponse } from "../../../server/src/contract/api";
import { formatDuration } from "../lib/dates";
import { lastCount, saveCount } from "../lib/listCount";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArchiveIcon,
  CaretDownIcon,
  CaretRightIcon,
  FileArrowUpIcon,
} from "@phosphor-icons/react";
import EmptyState from "../components/ui/EmptyState";
import {
  ProgressBar,
  BarLegend,
  StatusTag,
  estimateStatus,
} from "../components/topics/TopicProgress";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  FADE_IN,
  HEADING,
  ICON_BTN,
  INPUT,
  PAGE_TITLE,
  SHEET,
} from "../components/ui/classes";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../components/ui/Skeleton";
import { subjectDot } from "../components/ui/subjectColor";

type Subject = Json<SubjectsResponse>["subjects"][number];
type TopicProgress = Json<TopicProgressResponse>["topics"][number];

// shown once after a Form 5 import
function importMessage({ created, updated }: ImportSubjectsResponse) {
  const subjects = (n: number) => `${n} ${n === 1 ? "subject" : "subjects"}`;
  const done =
    created && updated
      ? `${subjects(created)} added and ${updated} updated`
      : created
        ? `${subjects(created)} added`
        : `${subjects(updated)} updated`;
  return `${done} from your Form 5. Add topics to a subject to get study priorities, and archive any old subjects.`;
}

// the desk-only row cells (bar, totals, status); the bar is aria-hidden, the text joins the link's name
function ProgressCells({ estimated, actual }: { estimated: number; actual: number }) {
  const status = estimateStatus(estimated, actual);
  // a tag only where it says something new (over, or on target); under the estimate, the time left is more useful
  const tagged = status === "over" || status === "on-target";

  return (
    <>
      <div className="hidden desk:block">
        <ProgressBar estimatedSeconds={estimated} actualSeconds={actual} />
      </div>
      <span className="hidden text-[13px] font-[550] tabular-nums text-ink-2 desk:block">
        {/* no estimate means no topics yet, so the row stays quiet */}
        {estimated > 0 && (
          <>
            {formatDuration(actual)}
            <span className="sr-only"> studied</span> of {formatDuration(estimated)}
            <span className="sr-only"> estimated</span>
          </>
        )}
      </span>
      <span className="hidden desk:block">
        {tagged ? (
          <StatusTag estimatedSeconds={estimated} actualSeconds={actual} />
        ) : (
          estimated > 0 && (
            <span className="text-[13px] font-medium tabular-nums text-ink-3">
              {formatDuration(estimated - actual)} left
            </span>
          )
        )}
      </span>
    </>
  );
}

// the list's boxes: the real heading with the Edit button's slot, rows with the phone dot + name + count
// and the desk bar, totals, tag and caret cells, then the real desk legend
function SubjectRowsSkeleton({ count }: { count: number }) {
  // known to be empty: no bones, the empty state follows
  if (count === 0) return <SkeletonRegion label="your subjects" className="mt-5 desk:mt-10" />;
  return (
    <SkeletonRegion label="your subjects" className="mt-5 desk:mt-10">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className={`${HEADING} min-w-0 text-[18px] desk:text-xl`}>Your subjects</h2>
        <span className="min-h-11 w-9 shrink-0" />
      </div>
      <ul className={SHEET}>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="flex items-center gap-1 border-line py-2.5 pr-2 pl-3.5 not-first:border-t">
            <div className="flex min-h-11 min-w-0 flex-1 items-center desk:grid desk:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_9rem_minmax(8rem,max-content)_auto] desk:gap-x-6">
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <Skeleton className="mt-2 size-2 shrink-0 rounded-full" />
                  <SkeletonLine className="w-32 max-w-full" />
                </div>
                <SkeletonLine className="w-20 pl-4 text-[13px]" />
              </div>
              <div className="hidden desk:block">
                <Skeleton className="h-2.5 rounded-[3px]" />
              </div>
              <div className="hidden desk:block">
                <SkeletonLine className="w-28 text-[13px]" />
              </div>
              <div className="hidden desk:block">
                <Skeleton className="h-5.5 w-20 rounded-[7px]" />
              </div>
              <Skeleton className="mx-1 size-5 shrink-0 rounded-md" />
            </div>
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-3 hidden desk:block">
        <BarLegend />
      </div>
    </SkeletonRegion>
  );
}

// the last visit's lists: AppLayout always fetches /subjects, Today fetches /progress/topics
function cachedLists() {
  return {
    subjects: cachedGet<Json<SubjectsResponse>>("/subjects")?.subjects,
    progress: cachedGet<Json<TopicProgressResponse>>("/progress/topics")?.topics,
  };
}

/** Subjects page at /subjects: each subject with its estimate progress; add, rename and archive. */
export default function Subjects() {
  const [cached] = useState(cachedLists);
  const fullyCached = Boolean(cached.subjects && cached.progress);
  const [subjects, setSubjects] = useState<Subject[]>(cached.subjects ?? []);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null); // which subject is being renamed(null = none)
  const [editName, setEditName] = useState("");
  const [editError, setEditError] = useState("");
  const [loading, setLoading] = useState(!fullyCached); // with both lists cached: no skeleton, a silent refresh
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const [progress, setProgress] = useState<TopicProgress[]>(cached.progress ?? []); // one row per active topic, used for "N topics"
  const [focusId, setFocusId] = useState<string | null>(null); // row whose rename button takes focus when it (re)appears
  const [lastArchived, setLastArchived] = useState<Subject | null>(null); // for "Archived X. Undo"
  const [editing, setEditing] = useState(false); // rename + archive buttons show only while editing
  const [adding, setAdding] = useState(false); // an add on its way: the button reads "Adding…"
  const [importNote, setImportNote] = useState("");
  const importNoteRef = useRef<HTMLParagraphElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set()); // subjects with a rename or archive change on its way
  const editToggleRef = useRef<HTMLButtonElement>(null);
  const focusToggleNext = useRef(false); // set when the toggle should take focus after the next render
  const writes = useRef(0); // bumped by every change, so a refresh that started before one is dropped
  // content that replaces a skeleton fades in; a cached revisit just appears
  const fadeIn = fullyCached ? "" : FADE_IN;

  // runs after every render: the toggle may only mount once a restored subject is back in the list
  useEffect(() => {
    if (focusToggleNext.current) {
      focusToggleNext.current = false;
      editToggleRef.current?.focus();
    }
  });

  // back from a Form 5 import: fill the note after mount (so screen readers hear it), then drop
  // the history state so a refresh doesn't repeat it
  useEffect(() => {
    const imported = (location.state as { imported?: ImportSubjectsResponse } | null)?.imported;
    if (!imported) return;
    const timer = setTimeout(() => {
      setImportNote(importMessage(imported));
      navigate(location.pathname, { replace: true, state: null });
    }, 100);
    return () => clearTimeout(timer);
  }, [location, navigate]);

  // arriving from the import, focus goes to what it did
  useEffect(() => {
    if (importNote) importNoteRef.current?.focus();
  }, [importNote]);

  // Load the list when the page opens (and on "Try again")
  useEffect(() => {
    const seen = writes.current;
    async function load() {
      try {
        const [data, progressData] = await Promise.all([
          apiFetch<Json<SubjectsResponse>>("/subjects"),
          apiFetch<Json<TopicProgressResponse>>("/progress/topics"),
        ]);
        // a change made meanwhile is newer than these replies
        if (writes.current !== seen) return;
        setSubjects(data.subjects);
        setProgress(progressData.topics);
        setLoadError("");
        saveCount("subjects", data.subjects.filter((s) => !s.is_archived).length);
      } catch (error) {
        // the cached list stays on screen when only the silent refresh fails
        if (!fullyCached) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load subjects",
          );
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attempt, fullyCached]);

  function retry() {
    setLoading(true);
    setAttempt(attempt + 1);
  }

  function topicCount(subjectId: string) {
    return progress.filter((p) => p.subject_id === subjectId).length;
  }

  // estimate vs actual summed over a subject's active topics (desk rows)
  function subjectTotals(subjectId: string) {
    const rows = progress.filter((p) => p.subject_id === subjectId);
    return {
      estimated: rows.reduce((sum, p) => sum + p.estimated_hours * 3600, 0),
      actual: rows.reduce((sum, p) => sum + p.actual_seconds, 0),
    };
  }

  // not optimistic: the new row needs the server's id. Held while the list loads, which would overwrite it
  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (adding || loading) return;
    setError("");
    setAdding(true);
    writes.current += 1;
    try {
      const data = await apiFetch<Json<SubjectResponse>>("/subjects", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      // New subject goes first, same as the server's ORDER BY created_at DESC
      setSubjects((prev) => [data.subject, ...prev]);
      setName("");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not add subject",
      );
    } finally {
      setAdding(false);
    }
  }

  function toggleEditing() {
    setEditing(!editing);
    setEditingId(null); // leaving edit mode drops an open rename form
    setFocusId(null); // so entering edit mode doesn't pull focus to an old row
  }

  function replaceSubject(updated: Subject) {
    setSubjects((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  function markPending(subjectId: string, busy: boolean) {
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(subjectId);
      else next.delete(subjectId);
      return next;
    });
  }

  function startEdit(subject: Subject) {
    if (pending.has(subject.id)) return; // the last rename is still on its way
    setEditingId(subject.id);
    setEditName(subject.name);
    setEditError("");
  }

  function closeEdit() {
    setFocusId(editingId);
    setEditingId(null);
    setEditError("");
  }

  // optimistic: the form closes on the new name; a failure puts the old name back and reopens the form with the draft
  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    const subjectId = editingId;
    const before = subjects.find((s) => s.id === subjectId);
    if (!subjectId || !before) return;
    const draft = editName;
    writes.current += 1;
    markPending(subjectId, true);
    replaceSubject({ ...before, name: draft.trim() });
    closeEdit();
    try {
      const data = await apiFetch<Json<SubjectResponse>>(`/subjects/${subjectId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: draft }),
      });
      replaceSubject(data.subject);
    } catch (error) {
      setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, name: before.name } : s)));
      setEditingId(subjectId);
      setEditName(draft);
      setEditError(
        error instanceof Error ? error.message : "Could not update the subject",
      );
    } finally {
      markPending(subjectId, false);
    }
  }

  // optimistic: the row moves (and "Archived X. Undo" shows) at once; a failure moves it back
  async function toggleArchived(subject: Subject) {
    if (loading || pending.has(subject.id)) return;
    const archiving = !subject.is_archived;
    const lastBefore = lastArchived;
    setError("");
    markPending(subject.id, true);
    writes.current += 1;
    replaceSubject({ ...subject, is_archived: archiving });
    if (archiving) {
      setLastArchived({ ...subject, is_archived: true });
    } else {
      setLastArchived(null);
      // the button pressed (Undo / Unarchive) disappears: focus the row's rename button, or the toggle outside edit mode
      if (editing) setFocusId(subject.id);
      else focusToggleNext.current = true;
    }
    try {
      const data = await apiFetch<Json<SubjectResponse>>(`/subjects/${subject.id}/archived`, {
        method: "PATCH",
        body: JSON.stringify({ is_archived: archiving }),
      });
      replaceSubject(data.subject);
    } catch (error) {
      replaceSubject(subject);
      setLastArchived(lastBefore);
      // the Undo that had focus is gone again: hand focus back to the returning row (or the toggle)
      if (archiving) {
        if (editing) setFocusId(subject.id);
        else focusToggleNext.current = true;
      }
      setError(
        error instanceof Error ? error.message : "Could not update the subject",
      );
      return;
    } finally {
      markPending(subject.id, false);
    }
    if (!archiving) {
      // /progress/topics leaves out archived subjects, so a restored one needs its topics again
      try {
        const progressData = await apiFetch<Json<TopicProgressResponse>>("/progress/topics");
        setProgress(progressData.topics);
      } catch {
        // the subject is restored; only its topic count is behind until the next visit
      }
    }
  }

  const active = subjects.filter((s) => s.is_archived === false);
  const archived = subjects.filter((s) => s.is_archived === true);

  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-paper px-4 pt-6 pb-28 text-ink sm:px-6 desk:w-full desk:max-w-[80rem] desk:min-h-0 desk:bg-transparent desk:px-10 desk:pt-10 desk:pb-16">
      <title>Subjects · StreakLy</title>
      {/* display:contents on phone; on desk the title and the add form share one row */}
      <div className="contents desk:grid desk:grid-cols-12 desk:items-end desk:gap-x-6">
        <h1 className={`${PAGE_TITLE} desk:col-span-7`}>Subjects</h1>
        <p className="mt-2 text-[15px] font-medium text-ink-2 desk:col-span-7">
          Group your topics by course.
        </p>

        {/* Add */}
        <form
          onSubmit={handleAdd}
          className="mt-6 desk:col-span-5 desk:col-start-8 desk:row-span-2 desk:row-start-1 desk:mt-0"
        >
          {/* a visible label: the placeholder disappears once you type (WCAG 3.3.2) */}
          <label htmlFor="name" className="mb-1 block text-[13px] font-bold text-ink-2">
            Subject name
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              id="name"
              value={name}
              placeholder="e.g. CMSC 128"
              onChange={(e) => setName(e.target.value)}
              required
              className={`flex-1 ${INPUT}`}
            />
            {/* aria-disabled, not disabled: the button keeps focus while the add is on its way */}
            <button
              type="submit"
              aria-disabled={adding || loading}
              className={`${BTN_PRIMARY} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
            >
              <PlusIcon aria-hidden className="size-5" />
              {adding ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
        {/* its own grid row on desk, so it doesn't stretch the title and form row */}
        <Link
          to="/subjects/import"
          className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline desk:col-span-5 desk:col-start-8 desk:justify-self-start"
        >
          <FileArrowUpIcon aria-hidden className="size-5" />
          Import from Form 5
        </Link>
      </div>
      {/* always mounted so screen readers hear the change */}
      <div role="status">
        {importNote && (
          <p ref={importNoteRef} tabIndex={-1} className={`mt-4 px-3.5 py-3 text-sm font-semibold ${SHEET}`}>
            {importNote}
          </p>
        )}
      </div>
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
              aria-disabled={pending.has(lastArchived.id)}
              onClick={() => toggleArchived(lastArchived)}
              className={`${BTN_QUIET} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
            >
              Undo
            </button>
          </div>
        )}
      </div>

      {loading && (
        <SubjectRowsSkeleton
          count={cached.subjects ? Math.min(8, cached.subjects.filter((s) => !s.is_archived).length) : lastCount("subjects", 4)}
        />
      )}

      {!loading && loadError && (
        <div className="mt-5">
          <p role="alert" className={ALERT}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={`mt-3 ${BTN_QUIET}`}>
            Try again
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !loadError && active.length === 0 && (
        <div className={`mt-5 desk:mt-10 ${fadeIn}`}>
          <EmptyState
            title="No subjects yet"
            action={
              <Link to="/subjects/import" className={BTN_QUIET}>
                Import from Form 5
              </Link>
            }
          >
            Add the courses you're taking this semester.
          </EmptyState>
        </div>
      )}

      {/* Active list */}
      {!loading && active.length > 0 && (
        <section aria-labelledby="subjects-heading" className={`mt-5 desk:mt-10 ${fadeIn}`}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="subjects-heading" className={`${HEADING} min-w-0 text-[18px] desk:text-xl`}>
              Your subjects
            </h2>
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
            {active.map((subject) =>
              editingId === subject.id ? (
                <li
                  key={subject.id}
                  className="border-line p-3.5 not-first:border-t"
                >
                  <form onSubmit={handleRename} className="flex flex-col gap-2.5">
                    <label htmlFor="edit-name" className="px-1 text-sm font-bold">
                      Rename subject
                    </label>
                    <input
                      type="text"
                      id="edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      autoFocus
                      className={INPUT}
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
                  key={subject.id}
                  className="flex items-center gap-1 border-line py-2.5 pr-2 pl-3.5 not-first:border-t"
                >
                  {/* the link wraps only the name so the buttons stay separate controls; dot + name are the identity */}
                  <Link
                    to={`/subjects/${subject.id}`}
                    className="group flex min-h-11 min-w-0 flex-1 items-center rounded-xl desk:grid desk:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_9rem_minmax(8rem,max-content)_auto] desk:gap-x-6"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span
                          aria-hidden
                          className={`mt-2 size-2 shrink-0 rounded-full ${subjectDot(subject.id)}`}
                        />
                        <span className="min-w-0 font-bold break-words group-hover:text-ember-ink">
                          {subject.name}
                        </span>
                      </span>
                      <span className="block pl-4 text-[13px] font-[550] text-ink-3">
                        {topicCount(subject.id)}{" "}
                        {topicCount(subject.id) === 1 ? "topic" : "topics"}
                      </span>
                    </span>
                    <ProgressCells {...subjectTotals(subject.id)} />
                    <CaretRightIcon
                      aria-hidden
                      className="mx-1 size-5 shrink-0 text-ink-3 transition desk:group-hover:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </Link>
                  {editing && (
                    <>
                      <button
                        type="button"
                        aria-label={`Rename ${subject.name}`}
                        autoFocus={focusId === subject.id}
                        aria-disabled={pending.has(subject.id)}
                        onClick={() => startEdit(subject)}
                        className={`${ICON_BTN} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
                      >
                        <PencilSimpleIcon aria-hidden className="size-5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Archive ${subject.name}`}
                        onClick={() => toggleArchived(subject)}
                        className={ICON_BTN}
                      >
                        <ArchiveIcon aria-hidden className="size-5" />
                      </button>
                    </>
                  )}
                </li>
              ),
            )}
          </ul>
          <div aria-hidden className="mt-3 hidden desk:block">
            <BarLegend />
          </div>
        </section>
      )}

      {/* Archived */}
      {archived.length > 0 && (
        <details className="group mt-3.5">
          <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2.5 rounded-lg px-1 text-[15px] font-[650] text-ink-2 hover:text-ink">
            <ArchiveIcon aria-hidden className="size-5" />
            Archived subjects ({archived.length})
            <CaretDownIcon
              aria-hidden
              className="ml-auto size-5 transition group-open:rotate-180"
            />
          </summary>
          <ul className="mt-1 flex flex-col gap-2">
            {archived.map((subject) => (
              <li
                key={subject.id}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-line-2 py-2 pr-2 pl-4"
              >
                <span className="min-w-0 flex-1 font-semibold break-words text-ink-3">
                  {subject.name}
                </span>
                <button
                  type="button"
                  aria-disabled={loading || pending.has(subject.id)}
                  onClick={() => toggleArchived(subject)}
                  className={`text-sm ${BTN_QUIET} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
                >
                  Unarchive
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
