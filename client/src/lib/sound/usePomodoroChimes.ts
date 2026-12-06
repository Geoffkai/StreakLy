import { useEffect } from "react";
import { isSessionRunning, readPomodoro, subscribeSession } from "../../components/today/shared";
import { claimChime, dueEnd, inBreak, nextEnd, type ChimeEnd } from "./chimeSchedule";
import { isFocusScreenOpen, playEffect, setAmbientOn, setBreak, shutdown } from "./engine";

const LOCK_NAME = "streakly-chime";
const TITLES = { focusEnd: "Break time · StreakLy", breakEnd: "Back to focus · StreakLy" };

// rings pomodoro chimes from the app layout, so they sound on every page
export function usePomodoroChimes(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wasRunning = isSessionRunning();
    // the pomodoro as last seen, so a break end still rings when the timer clears the key a moment before we look
    let prev = readPomodoro();
    let stoppedFor = ""; // the final end that already stopped the focus sounds
    // the title we replaced and the one we set
    let title: { before: string; ours: string } | null = null;

    function restoreTitle() {
      // a page may have set its own title since; leave that alone
      if (title && document.title === title.ours) document.title = title.before;
      title = null;
    }

    function ring(end: ChimeEnd) {
      const body = () => {
        // a tab that can't make sound must not take the chime from one that can
        if (navigator.userActivation?.hasBeenActive !== false) {
          if (!claimChime(end.key, localStorage)) return;
          playEffect(end.kind);
        }
        // a visible tab hears the bell and sees the page; only a hidden one needs the title
        if (!document.hidden) return;
        title = { before: title?.before ?? document.title, ours: TITLES[end.kind] };
        document.title = title.ours;
      };
      // locks make the claim one tab at a time; without them the key check alone is best effort
      if (navigator.locks) navigator.locks.request(LOCK_NAME, async () => body()).catch(() => {});
      else body();
    }

    // the break running out ends the session's sounds even when no timer is mounted to clear the key
    function finishSounds(end: ChimeEnd) {
      if (end.kind !== "breakEnd" || stoppedFor === end.key) return;
      stoppedFor = end.key;
      if (!isFocusScreenOpen()) setAmbientOn(false);
    }

    function recompute() {
      clearTimeout(timer);
      const now = Date.now();
      const p = readPomodoro();
      // ring a due end, dip the ambient in a break, wake at the next end
      const due = dueEnd(p, now);
      const next = nextEnd(p, now);
      setBreak(inBreak(p, now));
      // cleared just before we looked: its break end may still be due
      const cleared = !p && prev ? dueEnd(prev, now) : null;
      for (const end of [cleared?.kind === "breakEnd" ? cleared : null, due]) {
        if (!end) continue;
        ring(end);
        finishSounds(end);
      }
      prev = p;
      if (next) timer = setTimeout(recompute, Math.max(0, next.at - now));

      const running = isSessionRunning();
      // a finished or discarded session takes its focus sounds with it, unless the focus screen is still open
      if (wasRunning && !running && !isFocusScreenOpen()) setAmbientOn(false);
      wasRunning = running;
    }

    function onVisible() {
      if (document.visibilityState !== "visible") return;
      restoreTitle();
      recompute();
    }

    recompute();
    const unsubscribe = subscribeSession(recompute);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // logout unmounts the layout; its own effect so the watcher's cleanup above never shuts sounds down.
  // strictmode runs it once at mount in dev, which is harmless: nothing is playing yet
  useEffect(() => shutdown, []);
}
