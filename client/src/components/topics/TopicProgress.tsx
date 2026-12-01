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

// diagonal stripes = time spent past the estimate
const HATCH =
  "bg-[repeating-linear-gradient(135deg,var(--color-ink-2)_0_2px,transparent_2px_5px)]";

// dashed indigo = estimate, solid ink = actual; when over, the estimate shrinks so the overflow fits
export function ProgressBar({ estimatedSeconds, actualSeconds }: Props) {
  const isOver = actualSeconds > estimatedSeconds;
  const estimate = isOver ? (estimatedSeconds / actualSeconds) * 100 : 100;
  const actual = isOver ? estimate : (actualSeconds / estimatedSeconds) * 100;

  return (
    <div aria-hidden className="relative h-2.5">
      <span
        className="absolute inset-y-0 left-0 rounded-[3px] border-[1.5px] border-dashed border-indigo"
        style={{ width: `${estimate}%` }}
      />
      <span
        className="absolute inset-y-0 left-0 rounded-[3px] bg-ink-2"
        style={{ width: `${actual}%` }}
      />
      {isOver && (
        <span
          className={`absolute inset-y-0 rounded-r-[3px] border-[1.5px] border-l-0 border-ink-2 ${HATCH}`}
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
        <i className="inline-block h-[9px] w-[18px] rounded-[2px] border-[1.5px] border-dashed border-indigo" />
        Estimate
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="inline-block h-[9px] w-[18px] rounded-[2px] bg-ink-2" />
        Actual
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i
          className={`inline-block h-[9px] w-[18px] rounded-[2px] border-[1.5px] border-ink-2 ${HATCH}`}
        />
        Over estimate
      </span>
    </div>
  );
}

const TAG =
  "inline-flex shrink-0 items-center gap-1 rounded-[7px] border px-2 py-0.75 text-xs font-bold whitespace-nowrap";

export function StatusTag({ estimatedSeconds, actualSeconds }: Props) {
  const status = estimateStatus(estimatedSeconds, actualSeconds);

  if (status === "not-started") {
    return (
      <span className={`${TAG} border-dashed text-ink-3`}>
        <CircleDashedIcon aria-hidden className="size-3.25" />
        Not started
      </span>
    );
  }
  if (status === "in-progress") {
    return (
      <span className={`${TAG} text-indigo`}>
        <CircleHalfIcon aria-hidden className="size-3.25" />
        In progress
      </span>
    );
  }
  if (status === "on-target") {
    return (
      <span className={`${TAG} text-sage`}>
        <CheckIcon aria-hidden className="size-3.25" />
        On target
      </span>
    );
  }
  return (
    <span className={`${TAG} gap-1.5 text-ink`}>
      <i
        aria-hidden
        className="inline-block size-[11px] rounded-[25%] border-[1.5px] border-ink-2 bg-[repeating-linear-gradient(135deg,var(--color-ink-2)_0_1.5px,transparent_1.5px_4px)]"
      />
      Over by {formatDuration(actualSeconds - estimatedSeconds)}
    </span>
  );
}
