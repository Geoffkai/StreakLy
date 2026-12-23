import React, { useState } from "react";
import { ALERT, BTN_PRIMARY, BTN_QUIET, INPUT } from "../ui/classes";

type Props = {
  note: string; // the one saved already, or ""
  typed: string;
  onType: (typed: string) => void;
  saving: boolean;
  onSave: (note: string) => Promise<void>;
  onCancel: () => void;
};

/** "Where will you pick up next time?" on the saved card. Saving it empty removes the note. */
export default function NoteForm({ note, typed, onType, saving, onSave, onCancel }: Props) {
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const text = typed.replace(/\s+/g, " ").trim(); // pasted text can hold tabs, which the API refuses
    if (text === note) {
      onCancel();
      return;
    }
    try {
      await onSave(text);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the note");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
      <label htmlFor="next-note" className="text-sm font-bold">
        Where will you pick up next time?
      </label>
      <input
        type="text"
        id="next-note"
        autoComplete="off"
        autoFocus
        maxLength={200}
        value={typed}
        onChange={(e) => onType(e.target.value)}
        aria-describedby="next-note-hint"
        className={INPUT}
      />
      <p id="next-note-hint" className="text-[13px] font-medium text-ink-3">
        Like: page 40, or exercise 3. Only you see it, and it clears after your next session on this topic.
        {note && " Save it empty to remove it now."}
      </p>
      {error && (
        <p role="alert" className={ALERT}>
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" aria-disabled={saving} className={`${BTN_PRIMARY} px-3 aria-disabled:opacity-60`}>
          {saving ? "Saving…" : "Save note"}
        </button>
        <button type="button" onClick={onCancel} className={BTN_QUIET}>
          Cancel
        </button>
      </div>
    </form>
  );
}
