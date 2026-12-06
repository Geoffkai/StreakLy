import { useId } from "react";
import { TIERS } from "./tiers";

// px per place: [3x3, 4x4]. A 4x4 uses the same squares on a bigger board, so it reads as the grid growing
const SIZES = { badge: [22, 30], row: [27, 30], hero: [42, 51] } as const;

const DAY: Record<string, string> = { l: "fill-ember", d: "fill-ember-deep", s: "fill-ember-300" };
const NIGHT: Record<string, string> = {
  l: "fill-ember-night",
  m: "fill-ember",
  d: "fill-ember-deep",
  s: "fill-ember-300/60",
  p: "fill-ember-200",
};

type Props = {
  tier: number;
  size: keyof typeof SIZES;
  variant?: "lit" | "outline" | "ghost"; // outline: not reached yet; ghost: a paused streak's best tier
  animate?: boolean; // light the squares up the stairs, once
};

/** A tier's Streak Grid: each cell an 8-unit rounded square on an 11-unit pitch. Decorative; the tier name is in text */
export default function TierMark({ tier, size, variant = "lit", animate = false }: Props) {
  // React's ids hold ":" or "«»", which break inside url(#…)
  const blurId = `tier-glow-${useId().replace(/\W/g, "")}`;
  const t = TIERS[tier];
  const n = t.grid.length;
  const box = n * 11 - 3;
  const px = SIZES[size][n === 3 ? 0 : 1];
  const fills = t.night ? NIGHT : DAY;

  // staircase order, bottom-left first, so the light climbs like the logo
  const cells = t.grid
    .flatMap((row, r) => [...row].map((ch, c) => ({ ch, x: c * 11, y: r * 11, step: c + (n - 1 - r) })))
    .sort((a, b) => a.step - b.step);
  const litCount = cells.filter((cell) => cell.ch !== ".").length;
  // the whole climb starts within 400ms, so a 16-square year doesn't drag
  const stagger = Math.min(50, 400 / Math.max(litCount - 1, 1));
  const peak = cells.find((cell) => cell.ch === "p");
  let k = 0;

  return (
    <svg aria-hidden width={px} height={px} viewBox={`0 0 ${box} ${box}`} className="block shrink-0 overflow-visible">
      {variant === "lit" && peak && (
        <>
          <defs>
            <filter id={blurId} x="-1" y="-1" width="3" height="3">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          {/* today's step glows; it settles once instead of pulsing, so the header stays still */}
          <rect
            x={peak.x - 1}
            y={peak.y - 1}
            width="10"
            height="10"
            rx="3"
            filter={`url(#${blurId})`}
            className={`fill-ember-night opacity-60 ${animate ? "motion-safe:animate-tier-glow-in" : ""}`}
          />
        </>
      )}
      {cells.map(({ ch, x, y }) => {
        const key = `${x}-${y}`;
        if (variant === "outline") {
          return ch === "." ? null : (
            <rect key={key} x={x + 0.75} y={y + 0.75} width="6.5" height="6.5" rx="1.6" className="fill-none stroke-ink-3/45 stroke-[1.5]" />
          );
        }
        if (variant === "ghost") {
          return <rect key={key} x={x} y={y} width="8" height="8" rx="2" className={ch === "." ? "fill-line" : "fill-line-2"} />;
        }
        if (ch === ".") {
          return <rect key={key} x={x} y={y} width="8" height="8" rx="2" className={t.night ? "fill-night-3" : "fill-ember-ink/14"} />;
        }
        return (
          <rect
            key={key}
            x={x}
            y={y}
            width="8"
            height="8"
            rx="2"
            className={`${fills[ch]} ${animate ? "motion-safe:animate-tier-light" : ""}`}
            style={animate ? { animationDelay: `${k++ * stagger}ms` } : undefined}
          />
        );
      })}
    </svg>
  );
}
