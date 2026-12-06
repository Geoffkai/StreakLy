import { SHEET } from "../ui/classes";
import { TIERS } from "../today/tiers";

type Props = {
  label: string;
  days: number;
  squareClass?: string; // only the current streak gets squares; one row of them is enough
  paused?: boolean; // current streak is 0 but there was one before: say "Paused", like Today
  tier?: number; // the current streak's milestone, named under the label (the mark lives on Today)
};

// one lit square per day, capped so a long streak doesn't fill the screen
const MAX_SQUARES = 30;

export default function StreakCard({ label, days, squareClass, paused, tier = -1 }: Props) {
  return (
    // min-w-0: the card is a grid column, so it may shrink below its widest word on a 320px phone
    <div className={`min-w-0 p-4 ${SHEET}`}>
      {paused ? (
        // smaller than a number so the word fits the 105px card on a 320px phone; on desk it grows with the
        // card (102px wide at 1024, 115px at 1280) and takes the number's 48px line so the labels line up
        <p className="font-display text-2xl leading-7.5 font-extrabold tracking-[-0.02em] text-ink-2 desk:text-[clamp(26px,2.3vw,34px)] desk:leading-[48px]">
          Paused
        </p>
      ) : (
        // wraps "days" under a long number instead of pushing the card wider; a 3-digit streak at 48px is
        // about 84px, inside the narrowest desk card (102px at 1024)
        <p className="flex flex-wrap items-baseline gap-x-1 font-display text-[30px] leading-none font-extrabold tracking-[-0.02em] desk:text-[48px]">
          {days}
          <span className="font-ui text-sm font-[650] tracking-normal text-ink-2">
            {days === 1 ? "day" : "days"}
          </span>
        </p>
      )}
      <p className="mt-1.5 text-[12.5px] font-[650] text-ink-2">{label}</p>
      {tier >= 0 && <p className="mt-1 text-[12.5px] font-bold text-ember-ink">{TIERS[tier].name}</p>}
      {days > 0 && squareClass && (
        <div aria-hidden className="mt-2.5 flex flex-wrap gap-[3px]">
          {Array.from({ length: Math.min(days, MAX_SQUARES) }, (_, i) => (
            <i key={i} className={`size-[9px] rounded-[25%] ${squareClass}`} />
          ))}
        </div>
      )}
    </div>
  );
}
