import { addDays, fromLocalDate, type CalendarDay, type Streak } from "./shared";

type Props = { today: string; days: CalendarDay[]; streak: Streak };

function caption(streak: Streak) {
  const n = streak.current;
  const inARow = `${n} ${n === 1 ? "day" : "days"} in a row.`;
  if (n > 0 && streak.studied_today) return [inARow, "Today already counts."];
  if (n > 0) return [inARow, "Still time today to keep it going."];
  if (streak.longest > 0) return ["Streak paused.", "Start again today."];
  return ["No days yet.", "One session today starts your streak."];
}

export default function WeekStrip({ today, days, streak }: Props) {
  // the last 7 days, oldest first, ending today
  const week = [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const date = addDays(today, -back);
    return {
      date,
      isToday: back === 0,
      label:
        back === 0
          ? "Today"
          : fromLocalDate(date).toLocaleDateString(undefined, {
              weekday: "short",
            }),
      lit: days.some((d) => d.date === date && d.total_seconds > 0),
    };
  });
  const litCount = week.filter((d) => d.lit).length;
  const [lead, rest] = caption(streak);

  return (
    <section className="px-0.5 pt-1 pb-5" aria-label={`Last 7 days: ${litCount} of 7 studied`}>
      <ol className="flex justify-between gap-1">
        {week.map((day) => (
          <li key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <span
              className={`relative block aspect-square w-full max-w-[42px] rounded-[25%] ${
                day.lit
                  ? "border-[1.5px] border-ember-ink"
                  : day.isToday
                    ? "border-2 border-ink"
                    : "border-[1.5px] border-dashed border-ink-3"
              } ${day.lit && day.isToday ? "outline-2 outline-offset-3 outline-ink" : ""}`}
            >
              {/* the signature: when today's first session is saved, this fill rises from the bottom; the ember-ink border keeps it 3:1 on paper */}
              <span
                aria-hidden
                className={`absolute inset-0 rounded-[inherit] bg-ember motion-safe:transition-[clip-path] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                  day.lit ? "[clip-path:inset(0)]" : "[clip-path:inset(100%_0_0_0)]"
                }`}
              />
            </span>
            <span
              className={`text-[12.5px] ${day.isToday ? "font-extrabold text-ink" : "font-semibold text-ink-2"}`}
            >
              {day.label}
            </span>
            <span className="sr-only">{day.lit ? "studied" : "no session"}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3.5 text-sm font-medium text-ink-2">
        <b className="text-ink">{lead}</b> {rest}
      </p>
    </section>
  );
}
