import { useEffect, useRef, useState } from "react";
import { FireIcon } from "@phosphor-icons/react";
import type { Streak } from "./shared";
import StreakSheet from "./StreakSheet";
import TierMark from "./TierMark";
import { TIERS, YEAR_EDGE, tierFor } from "./tiers";

// the tier the badge last showed, so its squares light up once when a new tier is reached, not on every visit
const SEEN_TIER_KEY = "streakly.tier";

function readSeenTier() {
  try {
    return Number(localStorage.getItem(SEEN_TIER_KEY) ?? -1);
  } catch {
    return -1;
  }
}

// one pill per stage, so each step is visible from across the screen; the mark shows the tiers in between.
// Every pill keeps a border (transparent) so it still has an edge in forced-colours mode
const PILL = [
  /* 1-6 days */ "min-h-11 gap-2 border border-transparent pl-3 pr-3.5 bg-ember-wash text-ember-ink hover:bg-ember-200",
  /* 7-29 */ "min-h-11 gap-2 border border-ember-300/70 pl-3 pr-3.5 bg-ember-200 text-ember-ink hover:border-ember-300",
  /* 30-99: warm gradient with night text, so it doesn't look like a second primary button */
  "min-h-12 gap-2 border border-transparent pl-1.5 pr-4 bg-linear-to-br from-ember-300 to-ember text-night shadow-[0_8px_20px_-10px_rgb(194_65_12/0.75)] hover:to-ember-deep/90",
  /* 100-199 */ "min-h-12 gap-2.5 border border-night-3 pl-2.5 pr-4 bg-night text-moon shadow-[0_10px_24px_-12px_rgb(22_20_42/0.8)] hover:bg-night-2",
  /* 200-364 */ "min-h-12 gap-2.5 border border-ember-night/60 pl-2.5 pr-4 bg-night text-moon shadow-[0_10px_24px_-12px_rgb(255_138_76/0.55)] hover:bg-night-2",
  /* 365+ */ `min-h-12 gap-2.5 pl-2.5 pr-4 text-moon ${YEAR_EDGE} shadow-[0_0_0_4px_rgb(255_138_76/0.12),0_12px_28px_-12px_rgb(255_138_76/0.7)]`,
];
const STAGE = [0, 0, 1, 1, 2, 3, 4, 5]; // tier index -> pill

export default function StreakBadge({ streak, className = "" }: { streak: Streak; className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [seenTier, setSeenTier] = useState(readSeenTier);
  // a streak that ran before but has no day yesterday or today is "paused", never "broken"
  const paused = streak.current === 0 && streak.longest > 0;
  const tier = tierFor(streak.current);
  // after a break, reaching a tier again counts as new
  if (tier < seenTier) setSeenTier(tier);

  useEffect(() => {
    try {
      localStorage.setItem(SEEN_TIER_KEY, String(tier));
    } catch {
      // private mode: the light-up just plays again next time
    }
  }, [tier]);

  // the name starts with the visible text (WCAG 2.5.3)
  const label = paused
    ? "Paused streak. Show milestones"
    : `${streak.current} ${streak.current === 1 ? "day" : "days"} streak${tier >= 0 ? `, ${TIERS[tier].name}` : ""}. Show milestones`;
  const stage = tier >= 0 ? STAGE[tier] : -1;
  const press = "transition-[background-color,border-color,box-shadow,scale] duration-160 ease-out active:scale-97";

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => dialogRef.current?.showModal()}
        className={`inline-flex shrink-0 cursor-pointer items-center rounded-full text-sm font-bold ${press} ${
          stage < 0 ? "min-h-11 gap-1.5 border border-line bg-sheet px-3.5 text-ink-2 hover:border-line-2" : PILL[stage]
        } ${className}`}
      >
        {tier >= 0 &&
          (stage === 2 ? (
            // the month pill is a gradient, so the mark sits on a light seat to keep its squares readable
            <span className="grid size-9 place-items-center rounded-full bg-sheet">
              <TierMark key={tier} tier={tier} size="badge" animate={tier > seenTier} />
            </span>
          ) : (
            // key: a new tier remounts the mark, so the light-up plays the moment a session reaches it
            <TierMark key={tier} tier={tier} size="badge" animate={tier > seenTier} />
          ))}
        <span className="inline-flex items-center gap-1">
          <FireIcon
            aria-hidden
            className={`size-[18px] shrink-0 ${
              stage < 0 ? "text-ink-3" : stage === 2 ? "text-night" : stage >= 3 ? "text-ember-night" : "text-ember-ink"
            }`}
          />
          {paused ? (
            "Paused"
          ) : (
            <b
              className={`font-display leading-none font-extrabold tracking-[-0.02em] tabular-nums ${stage >= 2 ? "text-2xl" : "text-xl"}`}
            >
              {streak.current}
            </b>
          )}
        </span>
      </button>
      <StreakSheet streak={streak} dialogRef={dialogRef} />
    </>
  );
}
