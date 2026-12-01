import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiFetch } from "../lib/api";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArchiveIcon,
  CaretDownIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import EmptyState from "../components/ui/EmptyState";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  HEADING,
  ICON_BTN,
  INPUT,
  SHEET,
} from "../components/ui/classes";

type Subject = { id: string; name: string; is_archived: boolean };
type TopicProgress = { subject_id: string };

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null); // which subject is being renamed(null = none)
  const [editName, setEditName] = useState("");
  const [editError, setEditError] = useState("");
  const [loading, setLoading] = useState(true); // hides the empty state until the first load ends
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const [progress, setProgress] = useState<TopicProgress[]>([]); // one row per active topic, used for "N topics"
  const [focusId, setFocusId] = useState<string | null>(null); // row whose rename button takes focus when it (re)appears
  const [lastArchived, setLastArchived] = useState<Subject | null>(null); // for "Archived X. Undo"

  // Load the list when the page opens (and on "Try again")
  useEffect(() => {
    async function load() {
      try {
        const [data, progressData] = await Promise.all([
          apiFetch("/subjects"),
          apiFetch("/progress/topics"),
        ]);
        setSubjects(data.subjects);
        setProgress(progressData.topics);
        setLoadError("");
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load subjects",
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attempt]);

  function retry() {
    setLoading(true);
    setAttempt(attempt + 1);
  }

  function topicCount(subjectId: string) {
    return progress.filter((p) => p.subject_id === subjectId).length;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const data = await apiFetch("/subjects", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      // New subject goes first, same as the server's ORDER BY created_at DESC
      setSubjects([data.subject, ...subjects]);
      setName("");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not add subject",
      );
    }
  }

  function replaceSubject(updated: Subject) {
    setSubjects(subjects.map((s) => (s.id === updated.id ? updated : s)));
  }

  function startEdit(subject: Subject) {
    setEditingId(subject.id);
    setEditName(subject.name);
    setEditError("");
  }

  function closeEdit() {
    setFocusId(editingId);
    setEditingId(null);
    setEditError("");
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setEditError("");
    try {
      const data = await apiFetch(`/subjects/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      });
      replaceSubject(data.subject);
      closeEdit();
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : "Could not update the subject",
      );
    }
  }

  async function toggleArchived(subject: Subject) {
    setError("");
    try {
      const data = await apiFetch(`/subjects/${subject.id}/archived`, {
        method: "PATCH",
        body: JSON.stringify({ is_archived: !subject.is_archived }),
      });
      replaceSubject(data.subject);
      if (subject.is_archived) {
        setLastArchived(null);
        setFocusId(subject.id);
        // /progress/topics leaves out archived subjects, so a restored one needs its topics again
        const progressData = await apiFetch("/progress/topics");
        setProgress(progressData.topics);
      } else {
        setLastArchived(data.subject);
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not update the subject",
      );
    }
  }

  const active = subjects.filter((s) => s.is_archived === false);
  const archived = subjects.filter((s) => s.is_archived === true);

  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-paper px-4 pt-8 pb-28 text-ink">
      <title>Subjects · StreakLy</title>
      <h1 className={`${HEADING} text-[30px] leading-tight`}>Subjects</h1>
      <p className="mt-2 text-[15px] font-medium text-ink-2">
        Group your topics by course.
      </p>

      {/* Add */}
      <form onSubmit={handleAdd} className="mt-6 flex gap-2">
        <label htmlFor="name" className="sr-only">
          Subject name
        </label>
        <input
          type="text"
          id="name"
          value={name}
          placeholder="e.g. CMSC 128"
          onChange={(e) => setName(e.target.value)}
          required
          className={`flex-1 ${INPUT}`}
        />
        <button type="submit" className={BTN_PRIMARY}>
          <PlusIcon aria-hidden className="size-5" />
          Add
        </button>
      </form>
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

      {loading && (
        <p className="mt-5 text-[15px] font-medium text-ink-2">Loading…</p>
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
        <div className="mt-5">
          <EmptyState title="No subjects yet">
            Add the courses you're taking this semester.
          </EmptyState>
        </div>
      )}

      {/* Active list */}
      {active.length > 0 && (
        <ul className={`mt-5 ${SHEET}`}>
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
                  <div className="flex gap-2">
                    <button type="submit" className={`flex-1 ${BTN_PRIMARY}`}>
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={closeEdit}
                      className={`flex-1 ${BTN_QUIET}`}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li
                key={subject.id}
                className="flex items-center gap-1 border-line py-2 pr-2 pl-3 not-first:border-t"
              >
                {/* the link wraps only tile + name so the buttons stay separate controls */}
                <Link
                  to={`/subjects/${subject.id}`}
                  className="group flex min-h-11 min-w-0 flex-1 items-center rounded-xl"
                >
                  <span
                    aria-hidden
                    className="grid size-10 shrink-0 place-items-center rounded-[25%] bg-line font-display text-lg font-bold text-ink-2"
                  >
                    {subject.name[0]}
                  </span>
                  <span className="min-w-0 flex-1 pl-3">
                    <span className="block font-bold break-words group-hover:text-ember-ink">
                      {subject.name}
                    </span>
                    <span className="block text-[13px] font-[550] text-ink-3">
                      {topicCount(subject.id)}{" "}
                      {topicCount(subject.id) === 1 ? "topic" : "topics"}
                    </span>
                  </span>
                  <CaretRightIcon
                    aria-hidden
                    className="mx-1 size-5 shrink-0 text-ink-3 transition group-hover:translate-x-0.5"
                  />
                </Link>
                <button
                  type="button"
                  aria-label={`Rename ${subject.name}`}
                  autoFocus={focusId === subject.id}
                  onClick={() => startEdit(subject)}
                  className={ICON_BTN}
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
              </li>
            ),
          )}
        </ul>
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
                  onClick={() => toggleArchived(subject)}
                  className={`text-sm ${BTN_QUIET}`}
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
