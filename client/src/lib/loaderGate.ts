import { useEffect, useState, useSyncExternalStore } from "react";

// A loader that appears for a split second reads as a flicker: show it only once a wait passes
// `delay`, and once shown keep it at least `minVisible` so it never blinks.
export function useLoaderGate(loading: boolean, delay = 300, minVisible = 500) {
  const [visible, setVisible] = useState(false);
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (loading && !visible) {
      timer = setTimeout(() => {
        setShownAt(Date.now());
        setVisible(true);
      }, delay);
    } else if (!loading && visible) {
      timer = setTimeout(() => setVisible(false), Math.max(0, minVisible - (Date.now() - shownAt)));
    }
    return () => clearTimeout(timer);
  }, [loading, visible, shownAt, delay, minVisible]);

  return visible;
}

// App-level waits (auth check, then AppLayout's subject colours) share one loader, so the hand-off
// from one wait to the next is one unbroken mark instead of two
let waiting = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Counts this component's wait toward the shared app loader while `loading` is true. */
export function useAppLoading(loading: boolean) {
  useEffect(() => {
    if (!loading) return;
    waiting += 1;
    emit();
    return () => {
      waiting -= 1;
      emit();
    };
  }, [loading]);
}

/** True while any app-level wait is open. Only AppLoader should need this. */
export function useAppLoadingActive() {
  return useSyncExternalStore(subscribe, () => waiting > 0);
}
