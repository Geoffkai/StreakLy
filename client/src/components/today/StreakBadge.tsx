import { Link } from "react-router";
import { FireIcon } from "@phosphor-icons/react";
import type { Streak } from "./shared";

export default function StreakBadge({ streak, className = "" }: { streak: Streak; className?: string }) {
  // a streak that ran before but has no day yesterday or today is "paused", never "broken"
  const paused = streak.current === 0 && streak.longest > 0;
  const lit = streak.current > 0;
  // the name starts with the visible text (WCAG 2.5.3)
  const label = paused
    ? "Paused streak. Open profile"
    : `${streak.current} ${streak.current === 1 ? "day" : "days"} streak. Open profile`;

  return (
    <Link
      to="/profile"
      aria-label={label}
      // a live streak gets the ember-wash pill (Brand & UI); no streak stays a calm white pill
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition ${
        lit
          ? "bg-ember-wash text-ember-ink hover:bg-ember-200"
          : "border border-line bg-sheet text-ink-2 hover:border-line-2"
      } ${className}`}
    >
      <FireIcon aria-hidden className={`size-5 shrink-0 ${lit ? "text-ember-ink" : "text-ink-3"}`} />
      {paused ? (
        "Paused"
      ) : (
        <b className="font-display text-xl leading-none font-extrabold tracking-[-0.02em] tabular-nums">
          {streak.current}
        </b>
      )}
    </Link>
  );
}
