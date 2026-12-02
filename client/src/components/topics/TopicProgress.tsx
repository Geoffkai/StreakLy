import { CheckIcon, CircleDashedIcon, CircleHalfIcon } from "@phosphor-icons/react";
import { formatDuration } from "../../lib/dates";

type Props = { estimatedSeconds: number; actualSeconds: number };

export type EstimateStatus = "not-started" | "in-progress" | "on-target" | "over";

// the one estimate rule for the app: within ±10% of the estimate (at least ±5m) is on target
// lives next to StatusTag so Insights imports both from one place
// eslint-disable-next-line react-refresh/only-export-components
export function estimateStatus(estSeconds: number, actualSeconds: number): EstimateStatus {
  const band = Math.max(estSeconds * 0.1, 5 * 60);
  if (actualSeconds === 0) return "not-started";
  if (actualSeconds > estSeconds + band) return "over";
  if (actualSeconds < estSeconds - band) return "in-progress";
  return "on-target";
}

// the three bar parts, shared by the bar and its legend (Brand & UI: indigo = estimate, ember = actual)
const ESTIMATE = "border-[1.5px] border-dashed border-indigo bg-indigo-wash";
const ACTUAL = "bg-ember";
// diagonal stripes = time spent past the estimate (a pattern, so it never relies on colour alone)
const HATCH =
  "border-[1.5px] border-ink-2 bg-[repeating-linear-gradient(135deg,var(--color-ink-2)_0_2px,transparent_2px_5px)]";

// when over, the estimate shrinks so the overflow fits
export function ProgressBar({ estimatedSeconds, actualSeconds }: Props) {
  // nothing planned and nothing studied: no empty box
  if (estimatedSeconds <= 0 && actualSeconds <= 0) return null;

  const isOver = actualSeconds > estimatedSeconds;
  const estimate = isOver ? (estimatedSeconds / actualSeconds) * 100 : 100;
  const actual = isOver ? estimate : (actualSeconds / estimatedSeconds) * 100;

  return (
    <div aria-hidden className="relative h-2.5">
      <span
        className={`absolute inset-y-0 left-0 rounded-[3px] ${ESTIMATE}`}
        style={{ width: `${estimate}%` }}
      />
      <span
        className={`absolute inset-y-0 left-0 rounded-[3px] ${ACTUAL}`}
        style={{ width: `${actual}%` }}
      />
      {isOver && (
        <span
          className={`absolute inset-y-0 rounded-r-[3px] border-l-0 ${HATCH}`}
          style={{ left: `${estimate}%`, width: `${100 - estimate}%` }}
        />
      )}
    </div>
  );
}

export function BarLegend() {
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs font-semibold text-ink-2">
      <span className="inline-flex items-center gap-1.5">
        <i className={`inline-block h-[9px] w-[18px] rounded-[2px] ${ESTIMATE}`} />
        Estimate
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={`inline-block h-[9px] w-[18px] rounded-[2px] ${ACTUAL}`} />
        Actual
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={`inline-block h-[9px] w-[18px] rounded-[2px] ${HATCH}`} />
        Over estimate
      </span>
    </div>
  );
}

// tinted chips like the Brand & UI subject board; every text pair is 4.5:1 or more
const TAG =
  "inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2 py-0.75 text-xs font-bold whitespace-nowrap";

export function StatusTag({ estimatedSeconds, actualSeconds }: Props) {
  const status = estimateStatus(estimatedSeconds, actualSeconds);

  if (status === "not-started") {
    return (
      <span className={`${TAG} bg-paper text-ink-2`}>
        <CircleDashedIcon aria-hidden className="size-3.25" />
        Not started
      </span>
    );
  }
  if (status === "in-progress") {
    return (
      <span className={`${TAG} bg-indigo-wash text-indigo`}>
        <CircleHalfIcon aria-hidden className="size-3.25" />
        In progress
      </span>
    );
  }
  if (status === "on-target") {
    // sage text on sage-wash is only 4.3:1, so the text stays ink and the check carries the sage
    return (
      <span className={`${TAG} bg-sage-wash text-ink`}>
        <CheckIcon aria-hidden className="size-3.25 text-sage" />
        On target
      </span>
    );
  }
  return (
    <span className={`${TAG} gap-1.5 bg-ember-wash text-ember-ink`}>
      <i
        aria-hidden
        className="inline-block size-[11px] rounded-[25%] border-[1.5px] border-ember-ink bg-[repeating-linear-gradient(135deg,var(--color-ember-ink)_0_1.5px,transparent_1.5px_4px)]"
      />
      Over by {formatDuration(actualSeconds - estimatedSeconds)}
    </span>
  );
}
