import { useEffect, useState } from "react";
import { useAppLoadingActive, useLoaderGate } from "../../lib/loaderGate";
import { repaintThemeColor } from "../../lib/useThemeColor";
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

const NAME = "streakly";

// The wordmark as in the header and sidebar. Its letters rise in one after another (the landing hero's
// word-rise at 300ms), then an ember line draws under it in step with the staircase. Reduced motion: the letters only
// fade in and the line sits still. Decorative: the status above already says "Loading StreakLy"
function Wordmark() {
  return (
    <span aria-hidden className="mt-5 flex flex-col">
      <span className="font-display text-[28px] leading-none font-extrabold tracking-[-0.035em] text-ink">
        {[...NAME].map((letter, i) => (
          <span
            key={i}
            // inline, so the animate-* shorthand can't reset it
            style={{ animationDelay: `${i * 40}ms` }}
            className="inline-block motion-safe:animate-letter-rise motion-reduce:animate-content-in"
          >
            {letter}
          </span>
        ))}
      </span>
      <span className="mt-2 h-[3px] origin-left rounded-full bg-ember motion-safe:animate-streak-draw" />
    </span>
  );
}

// a server on Render's free plan sleeps between visits and can take up to a minute to answer
const SLOW_AFTER = 6000;

// The one app-level loader: covers the screen while useAppLoading() waits are pending (auth check,
// subject colours), after 300ms and for at least 500ms. Rendered once, in App.
// An installed app starts with index.html's copy (#boot-loader) already on screen; this one takes over after it
export function AppLoader() {
  const booting = useBootLoader();
  return booting ? null : <GatedLoader />;
}

// mounted only after the boot copy is gone, so its 300ms delay starts fresh instead of popping in behind it
function GatedLoader() {
  const visible = useLoaderGate(useAppLoadingActive());
  return visible ? <AppLoaderCover /> : null;
}

// the waits hand off to each other (auth check, then subject colours) with a split-second gap between them
const SETTLED_AFTER = 150;

// keeps index.html's boot loader up until the app's first waits are done, then fades it out
function useBootLoader() {
  const active = useAppLoadingActive();
  const [booting, setBooting] = useState(() => document.getElementById("boot-loader") !== null);

  useEffect(() => {
    if (!booting || active) return;
    const timer = setTimeout(() => {
      const loader = document.getElementById("boot-loader");
      setBooting(false);
      repaintThemeColor(); // the boot script painted the status bar cream for the loader
      if (!loader) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        loader.remove();
        return;
      }
      loader.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: "ease-out" }).finished.then(() => loader.remove());
    }, SETTLED_AFTER);
    return () => clearTimeout(timer);
  }, [booting, active]);

  return booting;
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
      {/* the hint hangs below the brand, so nothing moves when it appears */}
      <div className="relative flex flex-col items-center">
        <LogoLoader label="Loading StreakLy" />
        <Wordmark />
        <p role="status" className="absolute top-full left-1/2 mt-6 w-max max-w-[30ch] -translate-x-1/2 text-center text-sm font-medium text-ink-2">
          {slow && "Waking up the server. After a quiet spell this can take up to a minute."}
        </p>
      </div>
    </div>
  );
}
