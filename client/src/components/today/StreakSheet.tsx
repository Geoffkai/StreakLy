import { useRef, type MouseEvent, type RefObject } from "react";
import { Link } from "react-router";
import { CheckIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { BTN_QUIET, ICON_BTN } from "../ui/classes";
import type { Streak } from "./shared";
import TierMark from "./TierMark";
import { TIERS, YEAR_EDGE, tierFor } from "./tiers";

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

// the dialog box itself also gets the scrollbar's presses, so "on the backdrop" means outside its rectangle
function onBackdrop(e: MouseEvent<HTMLDialogElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  return e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
}

/**
 * The milestones sheet the streak badge opens: where the streak is, the next step and every tier.
 * Statuses follow the current streak; a tier reached in an earlier streak stays lit, it's never taken back.
 */
export default function StreakSheet({ streak, dialogRef }: { streak: Streak; dialogRef: RefObject<HTMLDialogElement | null> }) {
  // a click only closes the sheet when it also started on the backdrop, so a text selection dragged out doesn't
  const downOnBackdrop = useRef(false);
  const { current, longest } = streak;
  const paused = current === 0 && longest > 0;
  const cur = tierFor(current);
  const best = tierFor(longest);
  const next = cur + 1 < TIERS.length ? cur + 1 : -1;
  const night = cur >= 0 && TIERS[cur].night;

  const lines: string[] = [];
  if (cur >= 0) {
    lines.push(streak.studied_today ? "Today counts." : `One session today makes it ${days(current + 1)}.`);
    if (next >= 0) lines.push(`Next: ${TIERS[next].name}, in ${days(TIERS[next].min - current)}.`);
    else lines.push("Every milestone is lit.");
    if (longest > current) lines.push(`Your longest streak is ${days(longest)}.`);
  } else if (paused) {
    lines.push("Any session today starts a new streak.", `Your longest streak is still ${days(longest)}.`);
  } else {
    lines.push("Your first session starts it.");
  }

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="streak-sheet-title"
      onPointerDown={(e) => (downOnBackdrop.current = onBackdrop(e))}
      onClick={(e) => downOnBackdrop.current && onBackdrop(e) && close()}
      // a bottom sheet on phones, a centred card on laptops. It slides in (fades under reduced motion) and closes at
      // once: an animated close needs `overlay`, which Firefox and Safari lack, so the sheet would flash in the page
      className={`m-0 mt-auto box-border max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain [scrollbar-color:var(--color-line-2)_transparent] [scrollbar-width:thin] rounded-t-[28px] border border-transparent bg-sheet p-0 text-ink shadow-[0_-12px_40px_-12px_rgb(30_27_46/0.35)] backdrop:bg-ink/45 focus-visible:-outline-offset-2 desk:m-auto desk:max-w-[440px] desk:rounded-[24px]
        transition-[translate,scale,opacity] duration-300 ease-out motion-reduce:duration-150 starting:open:opacity-0 motion-safe:starting:open:translate-y-full desk:motion-safe:starting:open:translate-y-0 desk:motion-safe:starting:open:scale-96
        backdrop:transition-opacity backdrop:duration-300 starting:open:backdrop:opacity-0`}
    >
      <div className="px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="flex items-center justify-between">
          <h2 id="streak-sheet-title" className="font-display text-[22px] leading-tight font-[750] tracking-[-0.02em]">
            Your streak
          </h2>
          <button type="button" aria-label="Close" onClick={close} className={`-mr-2 ${ICON_BTN}`}>
            <XIcon aria-hidden className="size-[22px]" />
          </button>
        </div>

        {/* hero: the current tier, big; the squares climb each time the sheet opens */}
        <div
          className={`mt-2 flex items-center gap-4 rounded-[20px] p-3.5 ${
            cur === TIERS.length - 1 ? `${YEAR_EDGE} text-moon` : night ? "bg-night text-moon" : cur >= 0 ? "bg-ember-wash" : "bg-paper"
          }`}
        >
          <span className={`grid size-[68px] shrink-0 place-items-center rounded-[17px] ${night ? "bg-night-2" : "bg-sheet"}`}>
            {cur >= 0 ? (
              <TierMark tier={cur} size="hero" animate />
            ) : paused ? (
              <TierMark tier={best} size="hero" variant="ghost" />
            ) : (
              // ghost, not outline: a lone outlined square in the big tile looks broken
              <TierMark tier={0} size="hero" variant="ghost" />
            )}
          </span>
          <div className="min-w-0">
            {paused ? (
              <p className="font-display text-[30px] leading-none font-extrabold tracking-[-0.03em] text-ink-2">Paused</p>
            ) : (
              <p className="font-display text-[40px] leading-none font-extrabold tracking-[-0.03em]">
                {current}{" "}
                <span className={`font-ui text-base font-[650] tracking-normal ${night ? "text-dusk" : "text-ink-2"}`}>
                  {current === 1 ? "day" : "days"}
                </span>
              </p>
            )}
            {cur >= 0 && (
              <p className={`mt-1.5 text-[15px] font-bold ${night ? "text-ember-night" : "text-ember-ink"}`}>{TIERS[cur].name}</p>
            )}
          </div>
        </div>

        <div className="mt-3 space-y-0.5 text-[14px] font-medium text-ink-2">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <h3 className="mt-4 text-[15px] font-bold text-ink">Spare day</h3>
        <p className="mt-1 text-[14px] font-medium text-ink-2">
          Miss one day and your streak continues if you study the next day. This works once in any 7 days. If
          you miss another day sooner, your streak counts only the days since the first miss. After two missed days in a
          row, your next session starts a new streak.
        </p>

        <h3 id="streak-sheet-milestones" className="mt-4 text-[15px] font-bold text-ink">
          Milestones
        </h3>
        <ol aria-labelledby="streak-sheet-milestones" className="mt-1">
          {TIERS.map((t, i) => {
            const earned = i <= best; // reached in this streak or an earlier one
            const isNext = i === next;
            return (
              <li key={t.min} aria-current={i === cur ? "step" : undefined} className="relative flex items-center gap-3 py-1.5">
                {i > 0 && (
                  <span
                    aria-hidden
                    className={`absolute -top-1.5 left-[21px] h-3 w-0.5 rounded-full ${earned ? "bg-ember-300" : "bg-line"}`}
                  />
                )}
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-[13px] ${
                    earned ? (t.night ? "bg-night" : "bg-ember-wash") : "bg-paper"
                  } ${isNext ? "ring-2 ring-ember-300 ring-offset-2 ring-offset-sheet" : ""}`}
                >
                  <TierMark tier={i} size="row" variant={earned ? "lit" : "outline"} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`min-w-0 text-[15px] font-bold ${earned || isNext ? "text-ink" : "text-ink-2"}`}>{t.name}</p>
                    {i === cur ? (
                      <span className="rounded-full bg-ember-deep px-2.5 py-1 text-[12px] font-bold text-sheet">Current</span>
                    ) : i < cur ? (
                      <span className="inline-flex items-center gap-1 text-[13px] font-bold text-sage">
                        <CheckIcon aria-hidden weight="bold" className="size-3.5" />
                        Reached
                      </span>
                    ) : isNext ? (
                      <span className="text-[13px] font-bold whitespace-nowrap text-ember-ink">
                        {paused ? "Start today" : current === 0 ? "First session" : `${days(t.min - current)} to go`}
                      </span>
                    ) : earned ? (
                      <span className="text-[13px] font-semibold whitespace-nowrap text-ink-3">Reached before</span>
                    ) : (
                      <span className="sr-only">Not reached yet</span>
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-ink-3">
                    {isNext && current > 0 ? `${current} of ${days(t.min)}` : days(t.min)}
                  </p>
                  {isNext && current > 0 && (
                    // width, not scaleX, so the rounded end keeps its shape; it draws in each time the sheet opens
                    <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                      <span
                        className="block h-full rounded-full bg-ember motion-safe:animate-bar-in"
                        style={{ width: `${(current / t.min) * 100}%` }}
                      />
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <Link to="/profile" className={`mt-4 w-full ${BTN_QUIET}`}>
          <UserIcon aria-hidden className="size-5" />
          Open profile
        </Link>
      </div>
    </dialog>
  );
}
