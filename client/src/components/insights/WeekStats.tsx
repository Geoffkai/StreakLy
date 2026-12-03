import { formatDuration } from "../../lib/dates";
import { SHEET } from "../ui/classes";
import { Skeleton, SkeletonLine } from "../ui/Skeleton";
import { studyLevel } from "./studyLevel";
import type { Report, WeekDay } from "./useWeekReport";

const LABEL = "text-[12.5px] font-[650] text-ink-2";
// clamp: "12h 30m" fits a half-width card on a 320px phone (22px) and grows to 30px on wider screens
// desk: on Analytics the card sits in the 5/12 column, so the size follows that column's width:
// "12h 30m" stays on one line from 1024px (~31px) and reaches 48px by about 1300px
const BIG =
  "mt-0.5 mb-2 font-display text-[clamp(22px,7vw,30px)] leading-[1.1] font-[750] tracking-[-0.02em] break-words desk:text-[clamp(30px,6vw_-_30px,48px)]";
const META = "text-[13px] font-[550] text-ink-3";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// the design's two-up stats card: time studied + days studied with a mini week of graded squares
export default function WeekStats({ report, week }: { report: Report; week: WeekDay[] }) {
  const studiedSubjects = report.subjects.filter((s) => s.total_seconds > 0).length;

  return (
    <dl className={`mt-3 grid grid-cols-2 ${SHEET}`}>
      <div className="min-w-0 p-4">
        <dt className={LABEL}>Time studied</dt>
        <dd className={BIG}>{formatDuration(report.total_seconds)}</dd>
        {/* one fact per line: on one line "subjects" wraps alone in a half-width card at 360px */}
        <dd className={META}>
          <span className="block">{plural(report.session_count, "session")}</span>
          <span className="block">{plural(studiedSubjects, "subject")}</span>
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
              // desk: the cap rises to 18px; flex-1 still shrinks them in a narrow card
              className={`aspect-square max-w-3.5 min-w-0 flex-1 rounded-[25%] desk:max-w-[18px] ${
                d.seconds > 0
                  ? `border-[1.5px] ${studyLevel(d.seconds).edge} ${studyLevel(d.seconds).fill}`
                  : "border border-dashed border-ink-3"
              } ${d.name === "Today" ? "outline-[1.5px] outline-offset-1 outline-ember-deep" : ""}`}
            />
          ))}
        </dd>
      </div>
    </dl>
  );
}

// same grid, cells and line boxes as the card above, so the numbers land without a shift
export function WeekStatsSkeleton() {
  return (
    <div className={`mt-3 grid grid-cols-2 ${SHEET}`}>
      <div className="min-w-0 p-4">
        <SkeletonLine className={`w-20 ${LABEL}`} />
        <SkeletonLine className={`w-[70%] ${BIG}`} />
        <div className={META}>
          <SkeletonLine className="w-16" />
          <SkeletonLine className="w-18" />
        </div>
      </div>
      <div className="min-w-0 border-l border-line p-4">
        <SkeletonLine className={`w-20 ${LABEL}`} />
        <SkeletonLine className={`w-[55%] ${BIG}`} />
        <div className="flex gap-1">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="aspect-square max-w-3.5 min-w-0 flex-1 rounded-[25%] desk:max-w-[18px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
