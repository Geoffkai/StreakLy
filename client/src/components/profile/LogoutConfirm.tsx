import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { ALERT, BTN_PRIMARY, BTN_QUIET } from "../ui/classes";
import { TIMER_KEYS, clearTimers } from "./timerKeys";

export default function LogoutConfirm({ onCancel }: { onCancel: () => void }) {
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const sessionRunning = TIMER_KEYS.some((key) => localStorage.getItem(key) !== null);

  // no navigate() here: the route guard sends logged-out users away by itself
  async function handleLogout() {
    if (loggingOut) return;
    setError("");
    setLoggingOut(true);
    clearTimers();
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Error logging out:", error);
        setError(error.message);
      }
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div>
      <p className="font-bold">Log out of StreakLy?</p>
      {sessionRunning && (
        <p className="mt-1 text-sm font-medium text-ink-2">
          A session is running. Logging out discards it.
        </p>
      )}
      {error && (
        <p role="alert" className={`mt-3 ${ALERT}`}>
          {error}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          autoFocus
          onClick={handleLogout}
          aria-disabled={loggingOut}
          className={BTN_PRIMARY}
        >
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
        <button type="button" onClick={onCancel} className={`${BTN_QUIET} min-h-12!`}>
          Cancel
        </button>
      </div>
    </div>
  );
}
