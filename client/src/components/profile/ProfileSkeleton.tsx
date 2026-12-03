import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import { HEADING, SHEET } from "../ui/classes";
import { lastCount } from "../../lib/listCount";

// The left column while /me and the streak load: ProfileHeader, the two StreakCards and AllTimeStats,
// each bone copying the loaded element's layout classes so Account settings below never moves
export default function ProfileSkeleton({ className }: { className: string }) {
  const current = lastCount("streak", 1);
  const longest = lastCount("longest-streak", 1);

  return (
    <SkeletonRegion label="your profile" className={className}>
      <div className="mt-5 flex items-start gap-3.5">
        <Skeleton className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <SkeletonLine className="w-40 text-[20px] leading-tight" />
          <SkeletonLine className="mt-0.5 w-52 max-w-full text-[14px]" />
          <SkeletonLine className="mt-0.5 w-44 text-[13px]" />
          <Skeleton className="mt-3 min-h-11 w-34 rounded-2xl" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        {/* the grid stretches the second card to the first one's height, squares included */}
        {[current > 0, false].map((squares, i) => (
          <div key={i} className={`min-w-0 p-4 ${SHEET}`}>
            <SkeletonLine className="w-14 text-[30px] leading-none desk:text-[48px]" />
            <SkeletonLine className="mt-1.5 w-24 text-[12.5px]" />
            {squares && <Skeleton className="mt-2.5 h-[9px] w-3/4 rounded-[3px]" />}
          </div>
        ))}
      </div>
      {current === 0 && longest === 0 && (
        <SkeletonLine className="mt-2.5 w-44 text-[13px]" />
      )}

      <div className="mt-7">
        <p aria-hidden className={`${HEADING} text-[18px]`}>
          All time
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 desk:gap-x-6 desk:gap-y-0 desk:border-t desk:border-line">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className={`flex min-w-0 flex-col-reverse p-4 ${SHEET} desk:rounded-none desk:border-0 desk:border-b desk:border-line desk:bg-transparent desk:px-0 desk:py-3 desk:shadow-none`}
            >
              <SkeletonLine className="mt-1 w-20 text-[12.5px]" />
              <SkeletonLine className="w-16 text-[clamp(20px,6.5vw,26px)] leading-tight" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
}
