import { useEffect, useState, type ReactNode } from "react";

// line on the app paper reads as an empty slot on both paper and white sheets
const BONE = "bg-line/75 motion-safe:animate-skeleton";

// A block placeholder. Size and radius come from className, copied from the element it stands for
// (e.g. "h-12 w-full rounded-2xl" for a button, "aspect-square w-full rounded-[25%]" for a day square).
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block ${BONE} ${className}`} />;
}

// One line of text. Give it the real text's size/leading classes and a width: the box is exactly one
// line box tall (1lh), the bar inside is cap-height-ish, so swapping in the text moves nothing.
export function SkeletonLine({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`flex h-[1lh] items-center ${className}`}>
      <span className={`h-[0.62em] w-full rounded-[0.3em] ${BONE}`} />
    </span>
  );
}

type RegionProps = {
  label?: string; // "today", "your subjects"... read once as "Loading today"; leave it off on all but one region per page
  className?: string; // the layout classes of the element the skeleton stands in for
  children?: ReactNode;
};

// Wraps one region's placeholders: aria-busy for assistive tech, data-skeleton for the capture scripts.
// The status sits outside the box so it never becomes a first/last child of the copied layout.
export function SkeletonRegion({ label, className = "", children }: RegionProps) {
  return (
    <>
      {label && <LoadingStatus text={`Loading ${label}`} />}
      <div aria-busy="true" data-skeleton className={className}>
        {children}
      </div>
    </>
  );
}

// Screen readers announce a status when its text changes, not text it already had when it appeared.
// So it mounts empty and the text follows a beat later (a load that ends sooner is never announced).
export function LoadingStatus({ text }: { text: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setShown(text), 100);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <span role="status" className="sr-only">
      {shown}
    </span>
  );
}
