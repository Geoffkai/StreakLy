import { useEffect, useState } from "react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import { formatDuration, localToday, toLocalDate } from "../../lib/dates";
import { HEADING, ICON_BTN, SHEET } from "../ui/classes";
import LoadError from "./LoadError";
import { shortDate } from "./weekDates";

type Day = { date: string; total_seconds: number };

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function firstOfThisMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export default function StudyCalendar({ refreshKey }: { refreshKey: number }) {
  const [month, setMonth] = useState(firstOfThisMonth);
  const [days, setDays] = useState<Day[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the load

  // day 0 of next month = the last day of this one
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const from = toLocalDate(month);
  const to = toLocalDate(lastDay);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch(`/progress/calendar?from=${from}&to=${to}`);
        setDays(data.days);
        setError("");
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Could not load the calendar",
        );
      }
    }
    load();
  }, [from, to, refreshKey, attempt]);

  const isThisMonth = from === toLocalDate(firstOfThisMonth());

  function changeMonth(step: number) {
    // aria-disabled, not disabled: disabling the focused arrow would drop focus to <body>
    if (step > 0 && isThisMonth) return;
    setDays(null); // don't light the new month with the old month's days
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
    <section aria-labelledby="calendar-h" className="mt-8">
      <h2 id="calendar-h" className={`${HEADING} text-[17px]`}>
        Study calendar
      </h2>

      <div className={`mt-3 px-3.5 pt-3.5 pb-4 ${SHEET}`}>
        <div className="mb-2 flex items-center justify-between">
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
            className={`${HEADING} text-[17px]`}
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
        ) : days === null ? (
          <p className="py-6 text-center text-sm text-ink-3">Loading…</p>
        ) : (
          <>
            <div aria-hidden className="mb-1.5 grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((w) => (
                <span
                  key={w}
                  className="text-center text-[11.5px] font-bold text-ink-3"
                >
                  {w}
                </span>
              ))}
            </div>
            <ol
              aria-label={`${title} study days`}
              className="grid grid-cols-7 gap-1.5"
            >
              {dates.map((d, i) => {
                const date = toLocalDate(d);
                const seconds = secondsByDate.get(date) ?? 0;
                const isFuture = date > today;
                let look = "border-[1.5px] border-dashed border-ink-3 font-bold text-ink-3";
                // ember-deep, not ember: white digits on it reach 5:1
                if (seconds > 0) look = "bg-ember-deep font-bold text-sheet";
                if (isFuture) look = "font-[550] text-ink-3";
                let label = seconds > 0 ? formatDuration(seconds) : "no session";
                if (isFuture) label = "upcoming";

                return (
                  <li
                    key={date}
                    style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                    className={`grid aspect-square min-w-0 place-items-center rounded-[25%] text-[13px] tabular-nums ${look} ${
                      date === today ? "outline-2 outline-offset-2 outline-ink" : ""
                    }`}
                  >
                    <span aria-hidden>{d.getDate()}</span>
                    <span className="sr-only">
                      {shortDate(d)}: {label}
                      {date === today && ", today"}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] font-semibold text-ink-2">
              <span aria-hidden className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-[25%] bg-ember-deep" />
                Studied
              </span>
              <span aria-hidden className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-[25%] border-[1.5px] border-dashed border-ink-3" />
                No session
              </span>
              <p className="ml-auto font-bold text-ink">
                {days.length} {days.length === 1 ? "study day" : "study days"}{" "}
                this month
              </p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
