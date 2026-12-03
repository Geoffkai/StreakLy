import { useEffect, useState } from "react";
import { useAppLoadingActive, useLoaderGate } from "../../lib/loaderGate";
import { LoadingStatus } from "./Skeleton";

// the five lit squares of the mark, bottom-left up to top-right, in the order they light
const STAIRS = [
  { x: 0, y: 22, delay: "0s" },
  { x: 11, y: 22, delay: "0.2s" },
  { x: 11, y: 11, delay: "0.4s" },
  { x: 22, y: 11, delay: "0.6s" },
  { x: 22, y: 0, delay: "0.8s", top: true },
];
const UNLIT = [
  { x: 0, y: 0 },
  { x: 11, y: 0 },
  { x: 0, y: 11 },
  { x: 22, y: 22 },
];

type Props = { size?: number; label?: string; className?: string };

// the logo mark (public/logo.svg) with its staircase lighting in order; still and fully lit under reduced motion
export default function LogoLoader({ size = 48, label = "Loading", className = "" }: Props) {
  return (
    <div className={className}>
      <svg aria-hidden width={size} height={size} viewBox="0 0 30 30" className="block">
        {UNLIT.map(({ x, y }) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="8" height="8" rx="2" className="fill-line" />
        ))}
        {STAIRS.map(({ x, y, delay, top }) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="8"
            height="8"
            rx="2"
            // inline, so the animate-* shorthand can't reset it
            style={{ animationDelay: delay }}
            className={`${top ? "fill-ember-deep" : "fill-ember"} motion-safe:animate-logo-step`}
          />
        ))}
      </svg>
      <LoadingStatus text={label} />
    </div>
  );
}

// a server on Render's free plan sleeps between visits and can take up to a minute to answer
const SLOW_AFTER = 6000;

// The one app-level loader: covers the screen while useAppLoading() waits are pending (auth check,
// subject colours), after 300ms and for at least 500ms. Rendered once, in App.
export function AppLoader() {
  const visible = useLoaderGate(useAppLoadingActive());
  return visible ? <AppLoaderCover /> : null;
}

function AppLoaderCover() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);

  return (
    // app paper on top of everything, so nothing half-built shows through. No aria-busy here:
    // it would hold back the status messages inside
    <div className="app-theme fixed inset-0 z-50 grid place-items-center bg-paper text-ink">
      {/* the hint hangs below the mark, so the mark never moves when it appears */}
      <div className="relative">
        <LogoLoader label="Loading StreakLy" />
        <p role="status" className="absolute top-full left-1/2 mt-5 w-max max-w-[30ch] -translate-x-1/2 text-center text-sm font-medium text-ink-2">
          {slow && "Waking up the server. After a quiet spell this can take up to a minute."}
        </p>
      </div>
    </div>
  );
}
