import {
  BREAK_MS,
  FOCUS_MS,
  type RunningPomodoro,
  type RunningTimer,
} from "../components/today/shared";

const MIN_MS = 60 * 1000;

/** The tab title for what is running, or null when nothing is (a finished phase counts as nothing). */
export function sessionTitle(
  timer: RunningTimer | null,
  pomodoro: RunningPomodoro | null,
  now: number,
): string | null {
  if (timer) {
    const minutes = Math.floor(Math.max(0, now - Date.parse(timer.startedAt)) / MIN_MS);
    const time =
      minutes < 60
        ? `${minutes} min`
        : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
    return `${time} · ${timer.topicName ?? "Study session"}`;
  }
  if (!pomodoro) return null;
  const length = pomodoro.phase === "focus" ? FOCUS_MS : BREAK_MS;
  const left = Math.ceil((length - Math.max(0, now - pomodoro.phaseStart)) / MIN_MS);
  if (left <= 0) return null;
  return pomodoro.phase === "focus"
    ? `${left} min left · ${pomodoro.topicName ?? "Study session"}`
    : `Break · ${left} min left`;
}

type TitleElement = { textContent: string | null };
export type ShownTitle = { el: TitleElement; own: string | null; ours: string };

/**
 * Puts `wanted` in the title element, or the page's own title back when it is null.
 *
 * @param shown What the last call returned: the element we wrote to, its own title and ours.
 */
export function showTitle(
  shown: ShownTitle | null,
  el: TitleElement | null,
  wanted: string | null,
): ShownTitle | null {
  // a text that isn't ours is one the page set since, so it is the page's own now
  const ours = shown?.el.textContent === shown?.ours ? shown : null;
  // per element: index.html's title sits behind the page's and shows again after logout
  if (ours && (ours.el !== el || wanted === null)) ours.el.textContent = ours.own;
  if (!el || wanted === null) return null;
  const own = ours?.el === el ? ours.own : el.textContent;
  if (el.textContent !== wanted) el.textContent = wanted;
  return { el, own, ours: wanted };
}
