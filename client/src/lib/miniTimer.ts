// The floating window for the running timer (Document Picture-in-Picture). Only one is ever open.

// not in TypeScript's DOM types yet, so just what is used here
type PictureInPicture = { requestWindow(options: { width: number; height: number }): Promise<Window> };

let current: Window | null = null;
// goes up on every open and close, so a window the browser hands over late is dropped
let request = 0;
const listeners = new Set<() => void>();

function show(next: Window | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function miniTimerSupported() {
  return "documentPictureInPicture" in window;
}

export function getWindow() {
  return current;
}

export function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Has to be called from a click. */
export async function openMiniTimer() {
  const api = (window as Window & { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;
  if (!api || current) return;
  const mine = ++request;
  let win: Window;
  try {
    win = await api.requestWindow({ width: 300, height: 220 });
  } catch {
    return; // refused by the browser: the button stays, to try again
  }
  if (mine !== request) return win.close();

  // the new document starts empty
  win.document.title = "StreakLy timer";
  win.document.documentElement.lang = document.documentElement.lang;
  win.document.body.className = "night bg-night font-ui text-moon";
  for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) {
    const copy = node.cloneNode(true) as Element;
    if (node instanceof HTMLLinkElement) copy.setAttribute("href", node.href);
    win.document.head.append(copy);
  }
  // fires however the window is closed, its own X included
  win.addEventListener("pagehide", () => {
    if (current === win) show(null);
  });
  show(win);
}

export function closeMiniTimer() {
  request++;
  if (!current) return;
  current.close();
  show(null);
}
