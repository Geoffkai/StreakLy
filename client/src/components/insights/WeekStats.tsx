import { formatDuration } from "../../lib/dates";
import { SHEET } from "../ui/classes";
import type { Report, WeekDay } from "./useWeekReport";

const LABEL = "text-[12.5px] font-[650] text-ink-2";
const BIG =
  "mt-0.5 mb-2 font-display text-[26px] leading-[1.1] font-[750] tracking-[-0.02em] sm:text-[30px]";
const META = "text-[13px] font-[550] text-ink-3";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// the design's two-up stats card: time studied + days studied with a mini week of squares
export default function WeekStats({ report, week }: { report: Report; week: WeekDay[] }) {
  const studiedSubjects = report.subjects.filter((s) => s.total_seconds > 0).length;

  return (
    <dl className={`mt-3 grid grid-cols-2 ${SHEET}`}>
      <div className="min-w-0 p-4">
        <dt className={LABEL}>Time studied</dt>
        <dd className={BIG}>{formatDuration(report.total_seconds)}</dd>
        <dd className={META}>
          {plural(report.session_count, "session")} · {plural(studiedSubjects, "subject")}
        </dd>
      </div>
      <div className="min-w-0 border-l border-line p-4">
        <dt className={LABEL}>Days studied</dt>
        <dd className={BIG}>{report.days_studied} of 7</dd>
        <dd aria-hidden className="flex gap-1">
          {week.map((d) => (
            <span
              key={d.date}
              // flex-1 + max-w so the seven squares shrink instead of overflowing at 320px
              className={`aspect-square max-w-3.5 min-w-0 flex-1 rounded-[25%] ${
                d.seconds > 0 ? "bg-ember-deep" : "border border-dashed border-ink-3"
              }`}
            />
          ))}
        </dd>
      </div>
    </dl>
  );
}
