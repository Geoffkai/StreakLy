import { formatDuration } from "../../lib/dates";
import { HEADING, SHEET } from "../ui/classes";

type Props = {
  totalSeconds: number;
  sessions: number;
  subjects: number;
  friends: number;
};

export default function AllTimeStats({ totalSeconds, sessions, subjects, friends }: Props) {
  const stats = [
    { label: "Time studied", value: formatDuration(totalSeconds) },
    { label: "Sessions", value: sessions.toLocaleString() },
    { label: "Subjects", value: subjects.toLocaleString() },
    { label: "Friends", value: friends.toLocaleString() },
  ];

  return (
    <section aria-labelledby="all-time-h" className="mt-7">
      <h2 id="all-time-h" className={`${HEADING} text-[18px]`}>
        All time
      </h2>
      {/* 2x2 on every width: each tile is 139px on a 320px phone, enough for "312h 05m" */}
      <dl className="mt-3 grid grid-cols-2 gap-2.5">
        {stats.map((stat) => (
          // flex-col-reverse: the number shows on top, but a screen reader hears the label first
          <div key={stat.label} className={`flex min-w-0 flex-col-reverse p-4 ${SHEET}`}>
            <dt className="mt-1 text-[12.5px] font-[650] text-ink-2">{stat.label}</dt>
            <dd className="font-display text-[clamp(20px,6.5vw,26px)] leading-tight font-extrabold tracking-[-0.02em] break-words">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
