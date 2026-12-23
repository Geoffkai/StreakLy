import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { readPomodoro, readRunningTimer, subscribeSession } from "../today/shared";
import { closeMiniTimer, getWindow, subscribe } from "../../lib/miniTimer";
import { sessionClock } from "../../lib/sessionClock";

/** Draws the running timer into the floating window, when one is open. */
export default function MiniTimer() {
  const win = useSyncExternalStore(subscribe, getWindow);
  // the layout goes away on logout, and the window goes with it
  useEffect(() => closeMiniTimer, []);
  return win && createPortal(<MiniClock win={win} />, win.document.body);
}

function MiniClock({ win }: { win: Window }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const update = () => setNow(Date.now());
    // the floating window's own timer: a hidden tab's timers can slow to once a minute
    const id = win.setInterval(update, 1000);
    const unsubscribe = subscribeSession(update);
    return () => {
      win.clearInterval(id);
      unsubscribe();
    };
  }, [win]);

  const clock = sessionClock(readRunningTimer(), readPomodoro(), now);
  const ended = clock === null;

  useEffect(() => {
    if (ended) closeMiniTimer();
  }, [ended]);

  if (!clock) return null;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 p-3 text-center">
      <p className="line-clamp-2 w-full text-sm font-semibold break-words text-dusk">{clock.label}</p>
      <div role="timer" className="text-[clamp(36px,18vw,72px)] leading-none font-bold tabular-nums">
        {clock.time}
      </div>
      <button
        type="button"
        // this window is the tab's, so this brings the tab forward
        onClick={() => window.focus()}
        className="mt-1 min-h-11 cursor-pointer rounded-xl border border-night-3 bg-night-2 px-4 text-sm font-bold transition hover:bg-night-3"
      >
        Open StreakLy
      </button>
    </main>
  );
}
