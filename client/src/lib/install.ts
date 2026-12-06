import { useSyncExternalStore } from "react";

// Chromium (Android Chrome, desktop Chrome/Edge) offers install through this event; Safari and Firefox never fire it
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// "prompt": we can open the browser's install dialog. "ios": no API, so we show the Share → Add to Home Screen steps
export type InstallMode = "prompt" | "ios" | null;

let deferred: InstallPromptEvent | null = null;
let installed = false;
let ios = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

// Chrome offers install after a little use of the site, maybe before any screen that asks is mounted: listen from the start (main.tsx)
export function listenForInstall() {
  installed =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true; // iOS home-screen app
  // iPadOS reports itself as a Mac, so touch support tells them apart
  ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keep Chrome's own mini-bar away; our buttons ask at a better moment
    deferred = event as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    emit();
  });
}

function getMode(): InstallMode {
  if (installed) return null;
  if (deferred) return "prompt";
  return ios ? "ios" : null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallMode() {
  return useSyncExternalStore(subscribe, getMode);
}

export async function promptInstall() {
  const event = deferred;
  if (!event) return;
  await event.prompt();
  await event.userChoice; // accepted: appinstalled hides every entry point
  // an event opens the dialog once; after a dismissal Chrome offers a new one on a later page load
  deferred = null;
  emit();
}
