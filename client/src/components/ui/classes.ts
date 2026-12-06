// one look for each control across every screen (Ember Evolved shapes, Brand & UI "Ember Paper" colours)
// input borders are ink-3 (5.3:1 on white), not line-2: line-2 is too faint for a control edge (WCAG 1.4.11)

export const INPUT =
  "min-h-12 w-full min-w-0 rounded-xl border-[1.5px] border-ink-3 bg-sheet px-3.5 text-base font-medium text-ink placeholder:text-ink-3 focus:border-ember-deep focus:outline-hidden focus:ring-2 focus:ring-ember-ink";

export const BTN_PRIMARY =
  "inline-flex min-h-12 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-ember-deep px-5 text-center font-bold text-sheet transition-[transform,background-color,border-color,color] duration-160 ease-out hover:bg-ember-ink active:scale-97 disabled:cursor-not-allowed disabled:opacity-60";

export const BTN_QUIET =
  "inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line-2 bg-sheet px-4 text-center font-bold text-ink transition-[transform,background-color,border-color,color] duration-160 ease-out hover:border-ink-2 active:scale-97 disabled:cursor-not-allowed disabled:opacity-60";

// tinted round action (Brand & UI's play button): ember-wash fill, ember-ink icon (5.6:1)
export const BTN_TINT =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-ember-wash text-ember-ink transition-[transform,background-color,color] duration-160 ease-out hover:bg-ember-200 active:scale-97";

export const ICON_BTN =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink-2 transition-[transform,background-color,color] duration-160 ease-out hover:bg-paper hover:text-ink active:scale-97 aria-disabled:active:scale-100";

export const ALERT =
  "rounded-xl bg-danger-wash px-3.5 py-3 text-sm font-semibold text-danger";

export const SHEET =
  "rounded-[20px] border border-line bg-sheet shadow-[0_1px_2px_rgb(30_27_46/0.05)] desk:shadow-[0_1px_2px_rgb(120_72_32/0.06),0_12px_28px_-16px_rgb(120_72_32/0.22)]";

export const HEADING = "font-display font-[750] tracking-[-0.02em]";

// page titles: one line on a 320px phone for short titles, wraps cleanly for long ones
export const PAGE_TITLE = `${HEADING} text-[26px] leading-tight break-words sm:text-[30px] desk:text-[40px] desk:leading-[1.05] desk:tracking-[-0.025em]`;

// loaded content replacing a skeleton fades in (opacity only, 150ms; none under reduced motion).
// Put it on a region's own root, never on an ancestor of a fixed overlay (FocusView): a running animation makes a stacking context
export const FADE_IN = "motion-safe:animate-content-in";

// a region refetching for new filters/week/month keeps its old data, dimmed (with aria-busy on the same element).
// The delay skips the dim for fast replies; dropping the class restores it at once.
// 85%, not 75%: dimmed ink-2 text stays 5.4:1 on sheet (75% fell to 4.3:1); ink-3 meta dips to 3.9:1 while stale
export const STALE = "opacity-85 transition-opacity delay-300 duration-200 ease-out";
