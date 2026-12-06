import { useEffect } from "react";

// the theme-color in index.html: the landing and login grey. (An installed app's boot loader paints cream over it
// until AppLoader removes the loader and calls repaintThemeColor.)
const BASE = "#f1efeb";

// every screen that wants a colour adds a claim; the newest claim wins and BASE is the fallback.
// Removing a claim repaints from what is left, so it doesn't matter in which order screens unmount.
// Mount order still matters: AppLayout claims before its pages mount because it waits on colorsReady first
const claims: { color: string }[] = [];

/** Sets the status bar to the newest claim, or the base grey when nothing claims it. */
export function repaintThemeColor() {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) meta.content = claims.at(-1)?.color ?? BASE;
}

// the phone's status bar takes its colour from <meta name="theme-color">: match it to the screen underneath
export function useThemeColor(color: string, active = true) {
  useEffect(() => {
    if (!active) return;
    const claim = { color };
    claims.push(claim);
    repaintThemeColor();
    return () => {
      claims.splice(claims.indexOf(claim), 1);
      repaintThemeColor();
    };
  }, [color, active]);
}
