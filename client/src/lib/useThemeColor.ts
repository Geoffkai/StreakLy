import { useEffect } from "react";

// every screen that wants a colour adds a claim; the newest claim wins and the colour from index.html is the fallback.
// Removing a claim repaints from what is left, so it doesn't matter in which order screens unmount.
// Mount order still matters: AppLayout claims before its pages mount because it waits on colorsReady first
const claims: { color: string }[] = [];
let fallback: string | null = null;

// the phone's status bar takes its colour from <meta name="theme-color">: match it to the screen underneath
export function useThemeColor(color: string, active = true) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (!meta || !active) return;
    fallback ??= meta.content;
    const claim = { color };
    claims.push(claim);
    meta.content = color;
    return () => {
      claims.splice(claims.indexOf(claim), 1);
      meta.content = claims.at(-1)?.color ?? fallback ?? "";
    };
  }, [color, active]);
}
