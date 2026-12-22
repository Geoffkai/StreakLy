import { useEffect, useState } from "react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { apiFetch, cachedGet } from "../../lib/api";
import type { CalendarResponse, Json } from "../../../../server/src/contract/api";
import { formatDuration, localToday, toLocalDate } from "../../lib/dates";
import { FADE_IN, HEADING, ICON_BTN, SHEET } from "../ui/classes";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import LoadError from "./LoadError";
import { STUDY_LEVELS, studyLevel } from "./studyLevel";
import { shortDate } from "./weekDates";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function firstOfThisMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Month grid of study days, shaded by hours studied. Stops at the current month. */
export default function StudyCalendar({ refreshKey }: { refreshKey: number }) {
  const [month, setMonth] = useState(firstOfThisMonth);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  // day 0 of next month = the last day of this one
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const from = toLocalDate(month);
  const to = toLocalDate(lastDay);
  const path = `/progress/calendar?from=${from}&to=${to}`;

  // the month the days belong to, so a new month never lights up with the old month's days
  const [loaded, setLoaded] = useState(() => {
    const cached = cachedGet<Json<CalendarResponse>>(path);
    return cached && { from, days: cached.days };
  });
  const days = loaded?.from === from ? loaded.days : (cachedGet<Json<CalendarResponse>>(path)?.days ?? null);

  useEffect(() => {
    let ignore = false; // a reply for a month the user already left
    async function load() {
      try {
        const data = await apiFetch<Json<CalendarResponse>>(path);
        if (ignore) return;
        setLoaded({ from, days: data.days });
        setError("");
      } catch (error) {
        if (ignore) return;
        setError(
          error instanceof Error ? error.message : "Could not load the calendar",
        );
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [from, path, refreshKey, attempt]);

  const isThisMonth = from === toLocalDate(firstOfThisMonth());

  function changeMonth(step: number) {
    // aria-disabled, not disabled: disabling the focused arrow would drop focus to <body>
    if (step > 0 && isThisMonth) return;
    setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
  }

  const today = localToday();
  const title = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  // the server only sends days that have sessions
  const secondsByDate = new Map((days ?? []).map((d) => [d.date, d.total_seconds]));
  const dates = Array.from(
    { length: lastDay.getDate() },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1),
  );
  // Monday-first: how many empty cells before day 1
  const offset = (month.getDay() + 6) % 7;

  return (
    // desk:mt-5 matches ProfileHeader's top margin, so both Profile columns start on one line
    <section aria-labelledby="calendar-h" className="mt-7 desk:mt-5">
      <h2 id="calendar-h" className={`${HEADING} text-[18px]`}>
        Study calendar
      </h2>

      <div className={`mt-3 px-3.5 pt-3.5 pb-4 ${SHEET}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
            className={ICON_BTN}
          >
            <CaretLeftIcon aria-hidden className="size-5" />
          </button>
          <h3
            aria-live="polite"
            className={`${HEADING} min-w-0 text-center text-[17px]`}
          >
            {title}
          </h3>
          <button
            type="button"
            aria-label="Next month"
            aria-disabled={isThisMonth}
            onClick={() => changeMonth(1)}
            className={`${ICON_BTN} aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent`}
          >
            <CaretRightIcon aria-hidden className="size-5" />
          </button>
        </div>

        {error ? (
          <LoadError
            message={error}
            onRetry={() => {
              setError("");
              setAttempt(attempt + 1);
            }}
          />
        ) : (
          <>
            <div aria-hidden className="mb-1.5 grid grid-cols-7 gap-1.5 desk:gap-2.5">
              {WEEKDAYS.map((w) => (
                <span
                  key={w}
                  className="text-center text-[11.5px] font-bold text-ink-3"
                >
                  {w}
                </span>
              ))}
            </div>
            {/* the month's real grid in neutral cells, so 5- and 6-week months keep their height */}
            {days === null ? (
              <SkeletonRegion className="grid grid-cols-7 gap-1.5 desk:gap-2.5">
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`pad-${i}`} />
                ))}
                {dates.map((d) => (
                  <Skeleton key={d.getDate()} className="aspect-square min-w-0 rounded-[25%]" />
                ))}
              </SkeletonRegion>
            ) : (
              <ol
                aria-label={`${title} study days`}
                className={`grid grid-cols-7 gap-1.5 desk:gap-2.5 ${FADE_IN}`}
              >
                {dates.map((d, i) => {
                  const date = toLocalDate(d);
                  const seconds = secondsByDate.get(date) ?? 0;
                  const isFuture = date > today;
                  let look = "border-[1.5px] border-dashed border-ink-3 font-bold text-ink-3";
                  // graded like the week strip; the darkest step switches its digits to sheet (ink fails there)
                  if (seconds > 0) {
                    const level = studyLevel(seconds);
                    look = `border-[1.5px] ${level.edge} ${level.fill} font-bold ${level.text}`;
                  }
                  if (isFuture) look = "font-[550] text-ink-3";
                  let label = seconds > 0 ? formatDuration(seconds) : "no session";
                  if (isFuture) label = "upcoming";

                  return (
                    <li
                      key={date}
                      style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                      className={`grid aspect-square min-w-0 place-items-center rounded-[25%] text-[13px] tabular-nums desk:content-center desk:gap-0.5 desk:text-[15px] ${look} ${
                        date === today ? "outline-2 outline-offset-2 outline-ember-deep" : ""
                      }`}
                    >
                      <span aria-hidden>{d.getDate()}</span>
                      {/* desk cells are ~95px, room for the time itself; the sr-only label already says it */}
                      {seconds > 0 && !isFuture && (
                        <span
                          aria-hidden
                          className="hidden text-[11px] leading-none font-semibold desk:block"
                        >
                          {formatDuration(seconds)}
                        </span>
                      )}
                      <span className="sr-only">
                        {shortDate(d)}: {label}
                        {date === today && ", today"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {/* the legend repeats in words what each shade means; screen readers get the exact time per day instead
                (and ", today" on today's cell, so the ring needs no legend item) */}
            <div
              aria-hidden
              className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] font-semibold text-ink-2"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-[25%] border-[1.5px] border-dashed border-ink-3" />
                No session
              </span>
              {STUDY_LEVELS.map((level) => (
                <span key={level.label} className="inline-flex items-center gap-1.5">
                  <span className={`size-3 rounded-[25%] border-[1.5px] ${level.edge} ${level.fill}`} />
                  {level.label}
                </span>
              ))}
            </div>
            {days === null ? (
              <SkeletonLine className="mt-2 w-36 text-[13px]" />
            ) : (
              <p className={`mt-2 text-[13px] font-bold text-ink ${FADE_IN}`}>
                {days.length} {days.length === 1 ? "study day" : "study days"}{" "}
                this month
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
