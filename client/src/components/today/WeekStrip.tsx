import { formatDuration } from "../../lib/dates";
import { SHEET } from "../ui/classes";
import { Skeleton, SkeletonLine } from "../ui/Skeleton";
import { STUDY_LEVELS, studyFill, studyLevel } from "../insights/studyLevel";
import { addDays, fromLocalDate, type CalendarDay, type Streak } from "./shared";

type Props = { today: string; days: CalendarDay[]; streak: Streak; className?: string };

function caption(streak: Streak, yesterdaySpare: boolean) {
  const n = streak.current;
  if (n > 0 && streak.studied_today) return [`${n}-day streak.`, "Today already counts."];
  if (n > 0 && yesterdaySpare) return [`Your ${n}-day streak is still going.`, "Study today to continue it."];
  if (n > 0) return [`${n}-day streak.`, "Still time today to keep it going."];
  if (streak.longest > 0) return ["Ready for a fresh start?", "Any session today starts a new streak."];
  return ["No days yet.", "One session today starts your streak."];
}

// same words as the Profile calendar legend, so the shades never rely on colour alone (screen readers get the minutes per day);
// desk prints the time under each square, so the legend is not needed there
function Legend() {
  return (
    <div
      aria-hidden
      className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-ink-2 desk:hidden"
    >
      <span className="inline-flex items-center gap-1">
        <span className="size-2.5 rounded-[25%] border border-dashed border-ink-3" />
        No session
      </span>
      {STUDY_LEVELS.map((level) => (
        <span key={level.label} className="inline-flex items-center gap-1">
          <span className={`size-2.5 rounded-[25%] border-[1.5px] ${level.edge} ${level.fill}`} />
          {level.label}
        </span>
      ))}
    </div>
  );
}

export default function WeekStrip({ today, days, streak, className = "" }: Props) {
  const spareDays = streak.spare_days ?? []; // an older API doesn't send them
  // the last 7 days, oldest first, ending today
  const week = [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const date = addDays(today, -back);
    const seconds = days.find((d) => d.date === date)?.total_seconds ?? 0;
    return {
      date,
      isToday: back === 0,
      // short weekday for every column, so 7 fit on a 320px phone; today is bold and ringed
      label: fromLocalDate(date).toLocaleDateString(undefined, { weekday: "short" }),
      seconds,
      lit: seconds > 0,
      spare: seconds === 0 && spareDays.includes(date),
    };
  });
  const litCount = week.filter((d) => d.lit).length;
  const [lead, rest] = caption(streak, spareDays.includes(addDays(today, -1)));

  return (
    <section className={`${SHEET} p-4 desk:border-0 desk:bg-transparent desk:shadow-none desk:p-0 ${className}`} aria-label={`Last 7 days: ${litCount} of 7 studied`}>
      <ol className="flex justify-between gap-1.5">
        {week.map((day) => (
          <li key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <span
              className={`text-xs desk:text-sm ${day.isToday ? "font-extrabold text-ink" : "font-semibold text-ink-2"}`}
            >
              {day.label}
            </span>
            <span
              className={`relative block aspect-square w-full max-w-[42px] rounded-[25%] desk:max-w-[76px] ${
                // only the lightest step gets the ember-deep edge (3:1 on white); dashed = no session
                day.lit ? `border-[1.5px] ${studyLevel(day.seconds).edge}` : "border-[1.5px] border-dashed border-ink-3"
              } ${day.spare ? "bg-ember-wash" : ""} ${day.isToday ? "outline-2 outline-offset-2 outline-ember-deep" : ""}`}
            >
              {/* graded by study time on the app's one scale (studyLevel); when today's first session
                  is saved, this fill rises from the bottom */}
              <span
                aria-hidden
                className={`absolute inset-0 rounded-[inherit] ${studyFill(day.seconds)} motion-safe:transition-[clip-path] motion-safe:duration-500 motion-safe:ease-out ${
                  day.lit ? "[clip-path:inset(0)]" : "[clip-path:inset(100%_0_0_0)]"
                }`}
              />
              {/* inside the square, so a spare day never changes the row's height; the sr-only line says it too */}
              {day.spare && (
                <span
                  aria-hidden
                  className="absolute inset-0 grid place-items-center text-[10px] font-bold tracking-[-0.03em] text-ember-ink desk:text-sm desk:tracking-normal"
                >
                  Spare
                </span>
              )}
            </span>
            {/* the sr-only line below already reads the time to screen readers */}
            {day.lit && (
              <span aria-hidden className="hidden text-xs font-semibold tabular-nums text-ink-2 desk:block">
                {formatDuration(day.seconds)}
              </span>
            )}
            <span className="sr-only">
              {day.isToday ? "today, " : ""}
              {day.lit ? `studied ${formatDuration(day.seconds)}` : day.spare ? "no session, spare day" : "no session"}
            </span>
          </li>
        ))}
      </ol>
      <Legend />
      <p className="mt-3 text-sm font-medium text-ink-2 desk:mt-4 desk:text-[17px]">
        <b className="text-ink">{lead}</b> {rest}
      </p>
    </section>
  );
}

// same boxes as the strip: label, square and (desk) time per day, the real legend, one caption line
export function WeekStripSkeleton() {
  return (
    <div className={`${SHEET} p-4 desk:border-0 desk:bg-transparent desk:shadow-none desk:p-0`}>
      <div className="flex justify-between gap-1.5">
        {[0, 1, 2, 3, 4, 5, 6].map((day) => (
          <div key={day} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <SkeletonLine className="w-6 max-w-full text-xs desk:w-8 desk:text-sm" />
            <Skeleton className="aspect-square w-full max-w-[42px] rounded-[25%] desk:max-w-[76px]" />
            <span className="hidden w-10 max-w-full desk:block">
              <SkeletonLine className="text-xs" />
            </span>
          </div>
        ))}
      </div>
      <Legend />
      <SkeletonLine className="mt-3 w-60 max-w-full text-sm desk:mt-4 desk:w-96 desk:text-[17px]" />
    </div>
  );
}
