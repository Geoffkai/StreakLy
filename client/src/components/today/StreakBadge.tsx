import { Link } from "react-router";
import { FireIcon } from "@phosphor-icons/react";
import type { Streak } from "./shared";

export default function StreakBadge({ streak }: { streak: Streak }) {
  // a streak that ran before but has no day yesterday or today is "paused", never "broken"
  const paused = streak.current === 0 && streak.longest > 0;
  // the name starts with the visible text (WCAG 2.5.3)
  const label = paused
    ? "Paused streak. Open profile"
    : `${streak.current} ${streak.current === 1 ? "day" : "days"} streak. Open profile`;

  return (
    <Link
      to="/profile"
      aria-label={label}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-line bg-sheet pr-3 pl-2.5 text-sm font-semibold text-ink transition hover:bg-paper"
    >
      <FireIcon
        aria-hidden
        className={`size-5.5 ${streak.current > 0 ? "text-ember-ink" : "text-ink-3"}`}
      />
      {paused ? (
        "Paused"
      ) : (
        <>
          <b className="font-display text-xl font-extrabold tracking-[-0.02em]">
            {streak.current}
          </b>
          {streak.current === 1 ? "day" : "days"}
        </>
      )}
    </Link>
  );
}
