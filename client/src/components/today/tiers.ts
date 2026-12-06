// Streak milestones, drawn as the logo's Streak Grid filling up.
// Close together early, where each day is a big step, then the 30/100/365 landmarks most streak apps share.
// Grid rows run top to bottom: "." off, "l" lit, "d" deep, "s" soft, "m" mid, "p" today's step (glows).
export type Tier = { min: number; name: string; grid: readonly string[]; night?: boolean };

export const TIERS: readonly Tier[] = [
  { min: 1, name: "First light", grid: ["...", "...", "l.."] },
  { min: 3, name: "Warming up", grid: ["...", ".l.", "ll."] },
  { min: 7, name: "One week", grid: ["..d", ".ll", "ll."] },
  { min: 14, name: "Two weeks", grid: ["..d", ".ll", "lld"] },
  { min: 30, name: "One month", grid: ["ssd", "sll", "lld"] },
  // past a month the grid grows a row and a column and moves onto the night tile
  { min: 100, name: "100-day mark", grid: ["...p", "..lm", ".lmd", "lmdd"], night: true },
  { min: 200, name: "200-day mark", grid: ["..sp", ".slm", "slmd", "lmdd"], night: true },
  { min: 365, name: "One year", grid: ["sssp", "sslm", "slmd", "lmdd"], night: true },
];

/** index of the highest tier reached in `days`; -1 below one day */
export function tierFor(days: number): number {
  return TIERS.findLastIndex((t) => days >= t.min);
}

// One year's ember edge, on the badge and the sheet: a gradient border around the night fill
export const YEAR_EDGE =
  "border-[1.5px] border-transparent [background:linear-gradient(var(--color-night),var(--color-night))_padding-box,linear-gradient(120deg,var(--color-ember-300),var(--color-ember-deep)_45%,var(--color-ember-night))_border-box]";
