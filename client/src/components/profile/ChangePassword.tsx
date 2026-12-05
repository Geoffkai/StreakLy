import { useRef, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { ALERT, BTN_PRIMARY, BTN_QUIET, INPUT } from "../ui/classes";

const MIN_LENGTH = 8;

// supabase answers this when "secure password change" wants a recent login first
const REAUTH_MESSAGE = "For safety, log out and log in again, then change your password.";

function needsReauth(error: { code?: string; message: string }) {
  return (
    error.code === "reauthentication_needed" ||
    /reauthenticat|recent login/i.test(error.message)
  );
}

type Props = {
  email: string;
  /** Called after the change; `othersLoggedOut` is false if other devices could not be signed out. */
  onChanged: (othersLoggedOut: boolean) => void;
  onCancel: () => void;
};

export default function ChangePassword({ email, onChanged, onCancel }: Props) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [error, setError] = useState(""); // supabase's answer, e.g. it wants a recent login
  const [saving, setSaving] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const tooShort = password.length < MIN_LENGTH;
    const mismatch = confirm !== password;
    setPasswordError(tooShort ? `Use at least ${MIN_LENGTH} characters.` : "");
    setConfirmError(!tooShort && mismatch ? "The passwords don't match." : "");
    setError("");
    // focus the field to fix, so its error is read with it
    if (tooShort) return passwordRef.current?.focus();
    if (mismatch) return confirmRef.current?.focus();

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(needsReauth(error) ? REAUTH_MESSAGE : error.message);
        return;
      }
      // a new password should end the old sessions elsewhere; if this fails the change still stands
      const { error: othersError } = await supabase.auth
        .signOut({ scope: "others" })
        .catch((err) => ({ error: err }));
      if (othersError) console.error(othersError);
      onChanged(!othersError);
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      {/* lets password managers save the new password under the right account */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <div>
        <label htmlFor="new-password" className="text-sm font-bold">
          New password
        </label>
        <input
          id="new-password"
          ref={passwordRef}
          type="password"
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={passwordError !== ""}
          aria-describedby="new-password-hint"
          className={`mt-1.5 ${INPUT}`}
        />
        <p
          id="new-password-hint"
          className={`mt-1.5 text-[13px] font-semibold ${passwordError ? "text-danger" : "text-ink-3"}`}
        >
          {passwordError || `At least ${MIN_LENGTH} characters.`}
        </p>
      </div>
      <div>
        <label htmlFor="confirm-password" className="text-sm font-bold">
          Confirm password
        </label>
        <input
          id="confirm-password"
          ref={confirmRef}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={confirmError !== ""}
          aria-describedby={confirmError ? "confirm-password-error" : undefined}
          className={`mt-1.5 ${INPUT}`}
        />
        {confirmError && (
          <p id="confirm-password-error" className="mt-1.5 text-[13px] font-semibold text-danger">
            {confirmError}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className={ALERT}>
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" aria-disabled={saving} className={BTN_PRIMARY}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className={`${BTN_QUIET} min-h-12!`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
