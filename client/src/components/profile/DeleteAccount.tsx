import { useState, type FormEvent } from "react";
import { apiFetch } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { ALERT, BTN_QUIET, INPUT } from "../ui/classes";
import { clearTimers } from "./timerKeys";

// a destructive action: danger red (Brand "Discard, errors"), white text 6.6:1
// while locked it turns danger-wash with red text (5.7:1), so the label stays readable instead of a faded button
const BTN_DANGER =
  "inline-flex min-h-12 min-w-0 cursor-pointer items-center justify-center rounded-2xl bg-danger px-3 py-2 text-center leading-tight font-bold text-sheet transition-[transform,background-color,border-color,color] duration-160 ease-out hover:bg-danger/90 active:scale-97 aria-disabled:cursor-not-allowed aria-disabled:bg-danger-wash aria-disabled:text-danger aria-disabled:hover:bg-danger-wash aria-disabled:active:scale-100";

const CONFIRM_WORD = "DELETE";

export default function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const confirmed = typed === CONFIRM_WORD;

  async function handleDelete(e: FormEvent) {
    e.preventDefault();
    // aria-disabled keeps the button focusable, so the click still arrives here
    if (!confirmed || deleting) return;
    setError("");
    setDeleting(true);
    try {
      await apiFetch<null>("/me", { method: "DELETE" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account.");
      setDeleting(false);
      return;
    }

    clearTimers();
    // local scope: the user no longer exists on the server, so a global sign-out would answer 403
    const { error: signOutError } = await supabase.auth
      .signOut({ scope: "local" })
      .catch((err) => ({ error: err }));
    if (signOutError) {
      // supabase keeps the session under "sb-..." keys: drop them so the next load is logged out
      Object.keys(localStorage)
        .filter((key) => key.startsWith("sb-"))
        .forEach((key) => localStorage.removeItem(key));
    }
    // a full load, not navigate(): RequireAuth would see the logged-out session first and send us to /login
    window.location.replace("/");
  }

  return (
    <form noValidate onSubmit={handleDelete}>
      <p className="font-bold">Delete your account?</p>
      <p id="delete-explain" className="mt-1 text-sm font-medium text-ink-2">
        This deletes your subjects, topics, study sessions, photos, plans, friends and
        reactions. It can't be undone.
      </p>
      <label htmlFor="delete-confirm" className="mt-3 block text-sm font-bold">
        Type {CONFIRM_WORD} to confirm
      </label>
      <input
        id="delete-confirm"
        autoFocus
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        aria-describedby="delete-explain delete-hint"
        className={`mt-1.5 ${INPUT}`}
      />
      <p id="delete-hint" className="mt-1.5 text-[13px] font-semibold text-ink-3">
        Type {CONFIRM_WORD} in capital letters.
      </p>
      {error && (
        <p role="alert" className={`mt-3 ${ALERT}`}>
          {error}
        </p>
      )}
      {/* stacked on phones: two columns leave "Delete account" too narrow at 320px */}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button
          type="submit"
          aria-disabled={!confirmed || deleting}
          className={BTN_DANGER}
        >
          {deleting ? "Deleting…" : "Delete account"}
        </button>
        <button type="button" onClick={onCancel} className={`${BTN_QUIET} min-h-12!`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
