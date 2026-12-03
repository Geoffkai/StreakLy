import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
import { HEADING, SHEET } from "../ui/classes";
import { lastCount } from "../../lib/listCount";

// each bone copies the layout classes of the loaded element it stands in for, so the swap moves nothing

const AVATAR = "size-10.5 shrink-0 rounded-xl";

// name line, then a 13px meta line: an inline span in a 16px block, so its line box is 24px
function NameAndMeta({ name, meta }: { name: string; meta: string }) {
  return (
    <>
      <SkeletonLine className={`${name} text-[15px]`} />
      <SkeletonLine className={`${meta} text-[13px] leading-6`} />
    </>
  );
}

export function FriendsSkeleton() {
  const incoming = lastCount("incoming", 1);
  const outgoing = lastCount("outgoing", 0);
  const friends = lastCount("friends", 1);

  return (
    <SkeletonRegion label="your friends">
      {(incoming > 0 || outgoing > 0) && (
        <div className="mb-7">
          <p aria-hidden className={`mb-3 text-[18px] leading-tight ${HEADING}`}>
            Requests
          </p>
          {Array.from({ length: incoming }, (_, i) => (
            <div key={i} className={`mb-3 p-4 ${SHEET}`}>
              <div className="mb-3 flex items-center gap-3">
                <Skeleton className={AVATAR} />
                <div className="min-w-0 flex-1">
                  <NameAndMeta name="w-32" meta="w-44" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="min-h-11 rounded-2xl desk:min-h-10" />
                <Skeleton className="min-h-11 rounded-2xl desk:min-h-10" />
              </div>
            </div>
          ))}
          {outgoing > 0 && (
            <div className={`divide-y divide-line ${SHEET}`}>
              {Array.from({ length: outgoing }, (_, i) => (
                <div key={i} className="flex items-center gap-x-3 px-4 py-3">
                  <Skeleton className={AVATAR} />
                  <div className="min-w-0 flex-1 basis-24">
                    <NameAndMeta name="w-28" meta="w-24" />
                  </div>
                  <Skeleton className="ml-auto min-h-11 w-20 rounded-2xl" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* the "Friends · N" row: a sheet on phones, a heading on desk */}
      <div className="mb-7">
        <div className="flex min-h-14 items-center gap-3 rounded-[20px] border border-line bg-sheet px-4 desk:min-h-10 desk:rounded-lg desk:border-0 desk:bg-transparent desk:px-0">
          <Skeleton className="size-5 rounded-md desk:hidden" />
          <SkeletonLine className="w-24 desk:text-[18px] desk:leading-tight" />
        </div>
        {/* the list starts closed on touch devices and open on desk */}
        {friends > 0 && (
          <div className="mt-2 hidden divide-y divide-line rounded-[20px] border border-line bg-sheet desk:block">
            {Array.from({ length: friends }, (_, i) => (
              <div key={i} className="flex items-center gap-x-3 px-4 py-3">
                <Skeleton className={AVATAR} />
                <div className="min-w-0 flex-1 basis-24">
                  <SkeletonLine className="w-28 text-[15px]" />
                  {/* the streak line is a flex span, so its box is the 13px line itself */}
                  <SkeletonLine className="w-24 text-[13px]" />
                </div>
                <Skeleton className="ml-auto min-h-11 w-22 rounded-2xl" />
              </div>
            ))}
          </div>
        )}
      </div>
    </SkeletonRegion>
  );
}

export function FeedSkeleton({ hasFriends }: { hasFriends: boolean }) {
  const posts = lastCount("feed", 3);

  if (posts === 0) {
    // the EmptyState box: squares, title, two lines of text, and "Find friends" when there are none
    return (
      <SkeletonRegion className="flex flex-col items-center rounded-[20px] border-[1.5px] border-dashed border-line-2 px-6 py-10">
        <Skeleton className="h-5 w-18 rounded-md" />
        <SkeletonLine className="mt-4 w-52 text-xl" />
        <SkeletonLine className="mt-1.5 w-60 max-w-full text-[15px]" />
        <SkeletonLine className="w-44 text-[15px]" />
        {!hasFriends && <Skeleton className="mt-5 min-h-11 w-32 rounded-2xl" />}
      </SkeletonRegion>
    );
  }

  return (
    <SkeletonRegion className={`${SHEET} divide-y divide-line`}>
      {Array.from({ length: posts }, (_, i) => (
        <div key={i} className="p-4">
          <div className="mb-3 flex items-center gap-3">
            <Skeleton className={AVATAR} />
            <div className="min-w-0 flex-1">
              <NameAndMeta name="w-32" meta="w-16" />
            </div>
          </div>
          <SkeletonLine className="mb-3 w-4/5 text-[15px]" />
          {/* ReactionBar: stacked icon + label on phones (50px), a row from sm (44px), pills on desk (36px) */}
          <div className="grid grid-cols-3 gap-2 desk:flex desk:flex-wrap">
            {[0, 1, 2].map((n) => (
              <Skeleton
                key={n}
                className="h-[50px] rounded-2xl sm:h-11 desk:h-9 desk:w-21 desk:rounded-full"
              />
            ))}
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}
