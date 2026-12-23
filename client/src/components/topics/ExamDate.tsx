import React, { useState } from "react";
import { ALERT, BTN_QUIET, INPUT, SHEET } from "../ui/classes";

type Props = {
  value: string | null | undefined; // YYYY-MM-DD; undefined while the api is older
  onSave: (examDate: string | null) => Promise<void>; // optimistic; rejects after rolling back
  busy: boolean; // a save for this subject is on its way, maybe one from before a remount
  className?: string;
};

export default function ExamDate({ value, onSave, busy, className = "" }: Props) {
  // null follows the saved date; a string is what the user has typed since
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const shown = draft ?? value ?? "";
  const nothingToClear = !value && !draft;

  async function save(examDate: string | null) {
    if (busy) return;
    setError("");
    setStatus("");
    try {
      await onSave(examDate);
      setDraft(null);
      setStatus(examDate ? "Exam date saved." : "Exam date cleared.");
    } catch (error) {
      // a failed save keeps the typed date to retry; a failed clear shows the old date again
      setDraft(examDate);
      setError(error instanceof Error ? error.message : "Could not save the exam date");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("");
    const year = Number(shown.slice(0, 4));
    if (!shown) setError("Enter a full date first.");
    else if (year < 2000 || year > 2100) setError("Use a year between 2000 and 2100.");
    else save(shown);
  }

  return (
    // noValidate: the messages here replace the browser's bubbles
    <form noValidate onSubmit={handleSubmit} className={`p-4 ${SHEET} ${className}`}>
      <label htmlFor="exam-date" className="block text-sm font-bold">
        Exam date
      </label>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <input
          type="date"
          id="exam-date"
          min="2000-01-01"
          max="2100-12-31"
          aria-invalid={!!error}
          aria-describedby={error ? "exam-date-error" : undefined}
          value={shown}
          readOnly={busy} // the reply replaces the draft, so a date typed meanwhile would be lost
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
            setStatus("");
          }}
          className={`${INPUT} flex-1 basis-36`}
        />
        {/* aria-disabled, not disabled: the buttons keep focus while a save is on its way */}
        <button
          type="submit"
          aria-disabled={busy}
          aria-label="Save exam date"
          className={`${BTN_QUIET} min-h-12 px-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
        >
          Save
        </button>
        <button
          type="button"
          aria-disabled={busy || nothingToClear}
          aria-label="Clear exam date"
          onClick={() => {
            if (nothingToClear || busy) return;
            setDraft("");
            save(null);
          }}
          className={`${BTN_QUIET} min-h-12 px-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
        >
          Clear
        </button>
      </div>
      {error && (
        <p id="exam-date-error" role="alert" className={`mt-2 ${ALERT}`}>
          {error}
        </p>
      )}
      {/* always mounted so screen readers hear the change */}
      <p role="status" className="text-[13px] font-medium text-ink-2 not-empty:mt-2">
        {status}
      </p>
    </form>
  );
}
