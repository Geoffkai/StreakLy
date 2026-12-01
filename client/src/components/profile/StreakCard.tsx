type Props = {
  label: string;
  days: number;
  squareClass: string;
  paused?: boolean; // current streak is 0 but there was one before: say "Paused", like Today
};

// one lit square per day, capped so a long streak doesn't fill the screen
const MAX_SQUARES = 30;

export default function StreakCard({ label, days, squareClass, paused }: Props) {
  return (
    <div className="flex-1 rounded-[20px] border border-line bg-sheet p-3.5">
      <p className="flex items-baseline font-display text-[30px] leading-none font-extrabold tracking-[-0.02em]">
        {paused ? (
          "Paused"
        ) : (
          <>
            {days}
            <span className="ml-1 font-ui text-sm font-[650] tracking-normal text-ink-2">
              {days === 1 ? "day" : "days"}
            </span>
          </>
        )}
      </p>
      <p className="mt-1.5 text-[12.5px] font-[650] text-ink-2">{label}</p>
      {days > 0 && (
        <div aria-hidden className="mt-2.5 flex flex-wrap gap-[3px]">
          {Array.from({ length: Math.min(days, MAX_SQUARES) }, (_, i) => (
            <i key={i} className={`size-[9px] rounded-[25%] ${squareClass}`} />
          ))}
        </div>
      )}
    </div>
  );
}
