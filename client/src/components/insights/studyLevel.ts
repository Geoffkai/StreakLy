// one ember ramp for every day square (Brand & UI): light, medium, most; a day with no session stays a dashed outline
// fixed hour steps, not "busiest day", so the same day looks the same on the week strip and the month calendar
// edge: only the lightest step needs the ember-deep border (ember-300 is 2.1:1 on white); the others are edged in their own fill
// text: what a number drawn on the square uses (ink is 5.6:1 on ember, but only sheet passes on ember-deep, 5.2:1)
export const STUDY_LEVELS = [
  { label: "Under 1h", fill: "bg-ember-300", edge: "border-ember-deep", text: "text-ink" },
  { label: "1–2h", fill: "bg-ember", edge: "border-ember", text: "text-ink" },
  { label: "2h+", fill: "bg-ember-deep", edge: "border-ember-deep", text: "text-sheet" },
];

export function studyLevel(seconds: number) {
  if (seconds < 3600) return STUDY_LEVELS[0];
  if (seconds < 2 * 3600) return STUDY_LEVELS[1];
  return STUDY_LEVELS[2];
}

export function studyFill(seconds: number) {
  return studyLevel(seconds).fill;
}
