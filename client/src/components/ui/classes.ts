// one look for each control across every screen (Ember Evolved .input / .btn-primary / .btn-quiet)
// borders are ink-2, not the design's line-2: line-2 is 1.58:1 and fails WCAG 1.4.11

export const INPUT =
  "min-h-13 w-full min-w-0 rounded-xl border-[1.5px] border-ink-2 bg-sheet px-3.5 text-base font-medium text-ink placeholder:text-ink-3 focus:border-ember-deep focus:outline-hidden focus:ring-2 focus:ring-ember-ink";

export const BTN_PRIMARY =
  "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ember-deep px-5 font-bold text-sheet transition hover:bg-ember-ink active:scale-98 disabled:cursor-not-allowed disabled:opacity-60";

export const BTN_QUIET =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line-2 bg-sheet px-4 font-bold text-ink transition hover:border-ink-2 disabled:cursor-not-allowed disabled:opacity-60";

export const ICON_BTN =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink-2 transition hover:bg-paper hover:text-ink";

export const ALERT =
  "rounded-xl bg-ember-wash px-3.5 py-3 text-sm font-semibold text-ember-ink";

export const SHEET = "rounded-[20px] border border-line bg-sheet";

export const HEADING = "font-display font-[750] tracking-[-0.02em]";
