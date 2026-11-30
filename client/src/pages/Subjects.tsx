import React, { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArchiveIcon,
  CaretDownIcon,
} from "@phosphor-icons/react";

type Subject = { id: string; name: string; is_archived: boolean };

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null); // which subject is being renamed(null = none)
  const [editName, setEditName] = useState("");

  // Load the list once when the page opens
  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch("/subjects");
        setSubjects(data.subjects);
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Could not load subjects",
        );
      }
    }
    load();
  }, []);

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
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const data = await apiFetch(`/subjects/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      });
      replaceSubject(data.subject);
      setEditingId(null);
    } catch (error) {
      setError(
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
      <h1 className="font-display text-[32px] leading-none font-extrabold tracking-[-0.03em]">
        Subjects
      </h1>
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
          className="min-h-12 min-w-0 flex-1 rounded-xl border-[1.5px] border-ink-2 bg-sheet px-3.5 text-base font-medium placeholder:text-ink-3 focus:border-ember-deep focus:outline-hidden focus:ring-3 focus:ring-ember-wash"
        />
        <button
          type="submit"
          className="flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl bg-ember-deep px-4 font-bold text-sheet transition hover:bg-ember-ink active:scale-98"
        >
          <PlusIcon aria-hidden weight="bold" />
          Add
        </button>
      </form>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-ember-wash px-3.5 py-3 text-sm font-semibold text-ember-ink "
        >
          {error}
        </p>
      )}

      {/* Empty state */}
      {active.length === 0 && (
        <div className="mt-5 flex flex-col items-center rounded-2xl border-[1.5px] border-dashed border-line-2 px-6 py-12 text-center ">
          <div aria-hidden className="flex gap-15">
            <span className="size-5 rounded-[24%] bg-line" />
            <span className="size-5 rounded-[24%] bg-line" />
            <span className="size-5 rounded-[24%] bg-line" />
          </div>
          <p className="mr-4 font-display text-xl font-bold">No subjects yet</p>
          <p className="mt-1.5 max-w-[30ch] text-[15px] text-ink-2">
            Add the courses you're taking this semester.
          </p>
        </div>
      )}

      {/* Active list */}
      <ul className="mt-5 flex flex-col gap-2.5">
        {active.map((subject) =>
          editingId === subject.id ? (
            <li
              key={subject.id}
              className="rounded-2xl border-[1.5px] border-ember-deep bg-sheet p-2.5 ring-3 ring-ember-wash"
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
                  className="min-h-12 rounded-xl border-[1.5px] border-ink-2 bg-sheet px-3.5 text-base font-medium focus:border-ember-deeep focus:outline-hidden focus:ring-3 focus:ring-ember-wash"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-11 flex-1 cursor-pointer rounded-xl bg-ember-deeep font-bold text-sheet transition hover:bg-ember-ink active:scale-98"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="min-h-11 flex-1 cursor-pointer rounded-xl border-[1.5px] border-line-2 font-bold text-ink-2 transition hover:bg-paper"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </li>
          ) : (
            <li
              key={subject.id}
              className="flex items-center gap-1 rounded-2xl border border-line bg-sheet py-2 pr-2 pl-3"
            >
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-[24%] bg-ember-wash font-display text-lg font-bold text-ember-ink"
              >
                {subject.name[0]}
              </span>
              <span className="min-w-0 flex-1 truncate pl-2 font-bold">
                {subject.name}
              </span>
              <button
                type="button"
                aria-label={`Rename ${subject.name}`}
                onClick={() => startEdit(subject)}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink-2 transition hover:bg-paper hover:text-ink"
              >
                <PencilSimpleIcon aria-hidden className="size-5" />
              </button>
              <button
                type="button"
                aria-label={`Archive ${subject.name}`}
                onClick={() => toggleArchived(subject)}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink-2 transition hover:bg-paper hover:text-ink"
              >
                <ArchiveIcon aria-hidden className="size-5" />
              </button>
            </li>
          ),
        )}
      </ul>

      {/* Archived */}
      {archived.length > 0 && (
        <details className="group mt-8">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg text-sm font-bold text-ink-2 hover:text-ink">
            Archived subjects ({archived.length})
            <CaretDownIcon
              aria-hidden
              weight="bold"
              className="transition group-open:rotate-180"
            />
          </summary>
          <ul className="mt-3 flex flex-col gap-2">
            {archived.map((subject) => (
              <li
                key={subject.id}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-line-2 py-2 pr-2 pl-4"
              >
                <span className="min-w-0 flex-1 truncate font-semibold text-ink-3">
                  {subject.name}
                </span>
                <button
                  type="button"
                  onClick={() => toggleArchived(subject)}
                  className="min-h-10 cursor-pointer rounded-xl border-[1.5px] border-line-2 bg-sheet px-3.5 text-sm font-bold text-ink-2 transition hover:border-ink-2 hover:text-ink"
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
