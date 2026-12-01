import { useEffect, useState } from "react";
import { SignOutIcon } from "@phosphor-icons/react";
import { apiFetch } from "../lib/api";
import { localToday } from "../lib/dates";
import { supabase } from "../lib/supabase";
import StreakCard from "../components/profile/StreakCard";
import StudyCalendar from "../components/insights/StudyCalendar";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  HEADING,
  SHEET,
} from "../components/ui/classes";

type Streak = { current: number; longest: number; studied_today: boolean };

// a running stopwatch / pomodoro lives here until it's saved
const TIMER_KEYS = ["streakly.timer", "streakly.pomodoro"];

export default function Profile() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [streak, setStreak] = useState<Streak | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const [error, setError] = useState(""); // log out failures
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [returnFocus, setReturnFocus] = useState(false); // after Cancel, focus goes back to "Log out"

  useEffect(() => {
    async function load() {
      try {
        const [me, streakData, session] = await Promise.all([
          apiFetch("/me"),
          apiFetch(`/progress/streak?today=${localToday()}`),
          supabase.auth.getSession(),
        ]);
        setName(me.profile.name);
        setStreak(streakData.streak);
        setEmail(session.data.session?.user.email ?? "");
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load your profile",
        );
      }
    }
    load();
  }, [attempt]);

  function retry() {
    setLoadError("");
    setAttempt(attempt + 1);
  }

  function cancelLogout() {
    setConfirming(false);
    setError("");
    setReturnFocus(true);
  }

  // no navigate() here: the route guard sends logged-out users away by itself
  async function handleLogout() {
    if (loggingOut) return;
    setError("");
    setLoggingOut(true);
    // the next account on this device must not see this user's running session
    TIMER_KEYS.forEach((key) => localStorage.removeItem(key));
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

  // "Geoff Tomagan" -> "GT"
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sessionRunning =
    confirming && TIMER_KEYS.some((key) => localStorage.getItem(key) !== null);

  return (
    <main className="mx-auto max-w-xl px-4 pt-8 pb-28">
      <title>Profile · StreakLy</title>
      <h1 className={`${HEADING} text-[30px] leading-tight`}>Profile</h1>

      {!streak && !loadError && (
        <p className="mt-5 text-[15px] font-medium text-ink-2">Loading…</p>
      )}

      {loadError && (
        <div className="mt-4">
          <p role="alert" className={ALERT}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={`mt-3 ${BTN_QUIET}`}>
            Try again
          </button>
        </div>
      )}

      {streak && (
        <>
          <div className="mt-4 flex items-center gap-3.5">
            <span
              aria-hidden
              className="grid size-14 shrink-0 place-items-center rounded-2xl bg-line text-lg font-extrabold text-ink-2"
            >
              {initials}
            </span>
            <div className="min-w-0">
              <p className="text-lg font-bold break-words">{name}</p>
              <p className="text-[13px] font-[550] break-words text-ink-3">
                {email}
              </p>
            </div>
          </div>

          <div className="mt-4.5 flex gap-2.5">
            <StreakCard
              label="Current streak"
              days={streak.current}
              squareClass="bg-ember"
              paused={streak.current === 0 && streak.longest > 0}
            />
            <StreakCard
              label="Longest streak"
              days={streak.longest}
              squareClass="bg-ink-2"
            />
          </div>

          <StudyCalendar refreshKey={0} />
        </>
      )}

      {confirming ? (
        <div className={`mt-4 p-4 ${SHEET}`}>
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
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={handleLogout}
              aria-disabled={loggingOut}
              className={`flex-1 ${BTN_PRIMARY}`}
            >
              {loggingOut ? "Logging out…" : "Log out"}
            </button>
            <button
              type="button"
              onClick={cancelLogout}
              className={`flex-1 ${BTN_QUIET}`}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          autoFocus={returnFocus}
          onClick={() => setConfirming(true)}
          className={`mt-4 w-full ${BTN_QUIET}`}
        >
          <SignOutIcon aria-hidden className="size-5" />
          Log out
        </button>
      )}
    </main>
  );
}
