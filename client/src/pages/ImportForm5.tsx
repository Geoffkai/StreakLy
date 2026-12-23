import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { apiFetch } from "../lib/api";
import type { ImportSubjectsResponse, Json, SubjectMatch, SubjectsResponse } from "../../../server/src/contract/api";
import { readForm5Pdf } from "../lib/form5/readForm5Pdf";
import type { Form5Course } from "../lib/form5/parseForm5";
import { setSubjectOrder } from "../components/ui/subjectColor";
import { saveCount } from "../lib/listCount";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  FADE_IN,
  HEADING,
  PAGE_TITLE,
  SHEET,
} from "../components/ui/classes";

const MAX_SUBJECTS = 30; // the most the server takes in one import

// seen goes back with the import, so the server can refuse a list that is out of date
type ReviewCourse = Form5Course & { seen: SubjectMatch };

const NOTES: Record<SubjectMatch, string> = {
  new: "",
  active: "Already in StreakLy",
  archived: "Will be restored",
};

// the server's rule: any active match (ignoring case) is kept as is; only archived ones get restored
function withMatches(courses: Form5Course[], subjects: Json<SubjectsResponse>["subjects"]): ReviewCourse[] {
  return courses.map((c) => {
    const matches = subjects.filter((s) => s.name.toLowerCase() === c.code.toLowerCase());
    if (matches.length === 0) return { ...c, seen: "new" };
    return { ...c, seen: matches.some((s) => !s.is_archived) ? "active" : "archived" };
  });
}

function unitsLabel(units: number | null) {
  if (units === null) return "No units";
  return `${units} ${units === 1 ? "unit" : "units"}`;
}

/**
 * Import page at /subjects/import: pick a Form 5, check the courses read from it,
 * add them as subjects. The PDF is read on this device; only codes and units are sent.
 */
export default function ImportForm5() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<ReviewCourse[] | null>(null); // null = still picking a file
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusInputNext = useRef(false); // set by "Choose another file", whose button goes away
  const mounted = useRef(false); // false once the user has left, so a late save doesn't pull them back
  const readRef = useRef<AbortController>(null); // the PDF read under way, stopped on leaving

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      readRef.current?.abort();
    };
  }, []);

  const reviewing = courses !== null;
  useEffect(() => {
    if (reviewing) headingRef.current?.focus();
    else if (focusInputNext.current) {
      focusInputNext.current = false;
      inputRef.current?.focus();
    }
  }, [reviewing]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || reading) return;
    setError("");
    setReading(true);
    try {
      readRef.current = new AbortController();
      const found = await readForm5Pdf(file, readRef.current.signal);
      const data = await apiFetch<Json<SubjectsResponse>>("/subjects");
      setUnticked(new Set());
      setCourses(withMatches(found, data.subjects));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not read that file");
      input.value = ""; // so picking the same file again is still a change
    } finally {
      setReading(false);
    }
  }

  function startOver() {
    focusInputNext.current = true;
    setCourses(null);
    setError("");
  }

  function toggle(code: string) {
    setUnticked((prev) => {
      const next = new Set(prev);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  const chosen = courses?.filter((c) => !unticked.has(c.code)) ?? [];
  const blocked =
    chosen.length === 0
      ? "Tick at least one course to add."
      : chosen.length > MAX_SUBJECTS
        ? `You can add up to ${MAX_SUBJECTS} at a time. Untick ${chosen.length - MAX_SUBJECTS}.`
        : "";
  // shown next to whatever was just pressed: the file input, or the buttons under the list
  const alert = error && (
    <p id="import-error" role="alert" className={`mt-4 ${ALERT}`}>
      {error}
    </p>
  );

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (saving || blocked) return;
    setError("");
    setSaving(true);
    let imported: ImportSubjectsResponse;
    try {
      imported = await apiFetch<ImportSubjectsResponse>("/subjects/import", {
        method: "POST",
        body: JSON.stringify({ subjects: chosen.map((c) => ({ name: c.code, units: c.units, seen: c.seen })) }),
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add your subjects");
      // the subjects may have changed, or been saved with only the reply lost: show how they are now
      const data = await apiFetch<Json<SubjectsResponse>>("/subjects").catch(() => null);
      if (data) setCourses((prev) => prev && withMatches(prev, data.subjects));
      setSaving(false);
      return;
    }
    try {
      const data = await apiFetch<Json<SubjectsResponse>>("/subjects");
      // same as AppLayout, so the new subjects' colours don't change on reload
      setSubjectOrder(data.subjects.map((s) => s.id).reverse());
      // so the Subjects skeleton reserves room for the new rows
      saveCount("subjects", data.subjects.filter((s) => !s.is_archived).length);
    } catch {
      // the import went through; the dots just fall back to first-seen order
    }
    if (mounted.current) navigate("/subjects", { replace: true, state: { imported } });
  }

  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-paper px-4 pt-6 pb-28 text-ink sm:px-6 desk:w-full desk:max-w-[80rem] desk:min-h-0 desk:bg-transparent desk:px-10 desk:pt-10 desk:pb-16">
      <title>Import Form 5 · StreakLy</title>
      <Link
        to="/subjects"
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
      >
        <CaretLeftIcon aria-hidden className="size-4" />
        Subjects
      </Link>
      <div className="desk:max-w-2xl">
        <h1 className={PAGE_TITLE}>Import from Form 5</h1>
        <p className="mt-2 text-[15px] font-medium text-ink-2">
          Your Form 5 is read on this device. Only course codes and units are saved.
        </p>

        {!courses && alert}
        {!courses && (
          <div className={`mt-6 p-4 ${SHEET}`}>
            <label htmlFor="form5" className="mb-2 block text-[13px] font-bold text-ink-2">
              Form 5 PDF
            </label>
            <input
              ref={inputRef}
              type="file"
              id="form5"
              accept="application/pdf"
              // aria-disabled, not disabled: the input keeps focus while the file is read
              aria-disabled={reading}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "import-error" : undefined}
              onClick={(e) => reading && e.preventDefault()}
              onChange={handleFile}
              className="block min-h-11 w-full min-w-0 cursor-pointer rounded-xl text-sm font-medium text-ink-2 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-2xl file:border file:border-solid file:border-ink-3 file:bg-sheet file:px-4 file:font-bold file:text-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            />
          </div>
        )}
        {/* always mounted so screen readers hear the change */}
        <p role="status" className="mt-3 text-sm font-semibold text-ink-2">
          {reading && "Reading your Form 5…"}
        </p>

        {courses && (
          <form onSubmit={handleImport} className={FADE_IN}>
            <h2
              ref={headingRef}
              tabIndex={-1}
              id="review-heading"
              className={`${HEADING} mb-2 text-[18px] desk:text-xl`}
            >
              Check your courses
            </h2>
            <p className="mb-2 text-[13px] font-medium text-ink-2">Untick any you don't want.</p>
            <ul aria-labelledby="review-heading" className={SHEET}>
              {courses.map((course) => (
                <li key={course.code} className="border-line not-first:border-t">
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3.5 py-2.5">
                    <input
                      type="checkbox"
                      checked={!unticked.has(course.code)}
                      onChange={() => toggle(course.code)}
                      className="size-5 shrink-0 cursor-pointer accent-ember-deep"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold break-words">{course.code}</span>
                      <span className="block text-[13px] font-[550] text-ink-3">
                        {unitsLabel(course.units)}
                        {NOTES[course.seen] && ` · ${NOTES[course.seen]}`}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {/* a row the parser drops must not go unnoticed */}
            <p className="mt-2 text-[13px] font-medium text-ink-2">
              Missing a course? You can add it by hand in Subjects.
            </p>
            {alert}
            {/* always mounted so screen readers hear the change */}
            <p id="pick-hint" role="status" className="mt-3 text-sm font-semibold text-ink-2">
              {blocked}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {/* aria-disabled, not disabled: the button keeps focus while the import is on its way */}
              <button
                type="submit"
                aria-disabled={saving || blocked !== ""}
                aria-describedby="pick-hint"
                className={`${BTN_PRIMARY} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
              >
                {saving
                  ? "Adding…"
                  : chosen.length === 0
                    ? "Import courses"
                    : `Import ${chosen.length} ${chosen.length === 1 ? "course" : "courses"}`}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={startOver}
                className={BTN_QUIET}
              >
                Choose another file
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
