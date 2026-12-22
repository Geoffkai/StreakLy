import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { CheckCircleIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import type { Json, RenameProfileResponse } from "../../../../server/src/contract/api";
import { ALERT, BTN_PRIMARY, BTN_QUIET, FADE_IN, HEADING, INPUT, SHEET } from "../ui/classes";

const MAX_NAME = 50; // same limit as PATCH /me

type Props = {
  name: string;
  email: string;
  createdAt: string;
  onRenamed: (name: string) => void;
};

export default function ProfileHeader({ name, email, createdAt, onRenamed }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // "Geoff Tomagan" -> "GT"
  const initials = name
    .split(" ")
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  // "December 2026"
  const since = new Date(createdAt).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  function startEditing() {
    setDraft(name);
    setError("");
    setSaved(false);
    setEditing(true);
  }

  function stopEditing() {
    // the Edit button comes back first, so there is something to focus
    flushSync(() => setEditing(false));
    editRef.current?.focus();
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmed = draft.trim();
    // focus the field to fix, so its error is read with it
    if (trimmed === "") {
      setError("Enter a name.");
      return nameRef.current?.focus();
    }
    if (trimmed.length > MAX_NAME) {
      setError(`Use ${MAX_NAME} characters or fewer.`);
      return nameRef.current?.focus();
    }
    // optimistic: show the new name at once; a failure puts it back and reopens the form with the draft
    const previous = name;
    setError("");
    setSaving(true);
    onRenamed(trimmed);
    stopEditing();
    try {
      const data = await apiFetch<Json<RenameProfileResponse>>("/me", {
        method: "PATCH",
        body: JSON.stringify({ name: trimmed }),
      });
      onRenamed(data.profile.name);
      setSaved(true);
    } catch (err) {
      onRenamed(previous);
      setDraft(trimmed);
      setError(err instanceof Error ? err.message : "Could not save your name.");
      setEditing(true); // the field's autoFocus takes focus back to it, with the error read alongside
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`mt-5 ${FADE_IN}`}>
      <div className="flex items-start gap-3.5">
        {/* ember is "you" in the app (your avatar, your reaction); friends get the other tints */}
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-ember-wash text-lg font-extrabold text-ember-ink"
        >
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`${HEADING} text-[20px] leading-tight break-words`}>{name}</p>
          {/* an email has no spaces: break only when it doesn't fit, preferring the natural points */}
          <p className="mt-0.5 text-[14px] font-[550] [overflow-wrap:anywhere] text-ink-2">{email}</p>
          <p className="mt-0.5 text-[13px] font-[550] text-ink-3">
            Studying since {since}
          </p>
          {!editing && (
            <button
              type="button"
              ref={editRef}
              onClick={startEditing}
              className={`mt-3 ${BTN_QUIET} text-sm`}
            >
              <PencilSimpleIcon aria-hidden className="size-4.5" />
              Edit profile
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form
          noValidate
          onSubmit={handleSave}
          className={`mt-4 p-4 ${SHEET}`}
        >
          <label htmlFor="profile-name" className="text-sm font-bold">
            Name
          </label>
          <input
            id="profile-name"
            ref={nameRef}
            autoFocus
            autoComplete="name"
            maxLength={MAX_NAME}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-invalid={error !== ""}
            aria-describedby={error ? "profile-name-error" : undefined}
            className={`mt-1.5 ${INPUT}`}
          />
          {error && (
            <p id="profile-name-error" role="alert" className={`mt-3 ${ALERT}`}>
              {error}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="submit" aria-disabled={saving} className={BTN_PRIMARY}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={stopEditing}
              className={`${BTN_QUIET} min-h-12!`}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* always rendered so screen readers hear "Saved." when it appears */}
      <p role="status" className="text-[13px] font-semibold text-ink-2">
        {saved && (
          // sage text fails on the warm paper, so the icon carries the colour
          <span className="mt-2 flex items-center gap-1.5">
            <CheckCircleIcon aria-hidden className="size-4 text-sage" />
            Saved.
          </span>
        )}
      </p>
    </div>
  );
}
