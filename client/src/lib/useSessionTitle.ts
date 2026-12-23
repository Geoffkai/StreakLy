import { useEffect } from "react";
import { readPomodoro, readRunningTimer, subscribeSession } from "../components/today/shared";
import { sessionTitle, showTitle, type ShownTitle } from "./sessionTitle";

// set while the layout is mounted, so a chime that rings after logout can't title a logged-out page
let onChime: ((title: string) => void) | null = null;

/** Shows a chime's title over the session's until this tab is looked at; a visible tab ignores it. */
export function showChimeTitle(title: string) {
  onChime?.(title);
}

// the only writer of the tab title besides the pages' own <title>
export function useSessionTitle(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let chime: string | null = null;
    let shown: ShownTitle | null = null;

    function update() {
      clearTimeout(timer);
      const session = sessionTitle(readRunningTimer(), readPomodoro(), Date.now());
      // React puts a page's <title> before index.html's, and the browser shows the first one
      shown = showTitle(shown, document.querySelector("head > title"), chime ?? session);
      if (session) timer = setTimeout(update, 1000);
    }

    function onVisibility() {
      if (document.hidden) return;
      chime = null;
      update();
    }

    onChime = (title) => {
      if (!document.hidden) return;
      chime = title;
      update();
    };
    update();
    const unsubscribe = subscribeSession(update);
    document.addEventListener("visibilitychange", onVisibility);
    // a route change swaps the title element, and a page can rename its own
    const observer = new MutationObserver(update);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      onChime = null;
      showTitle(shown, null, null);
    };
  }, []);
}
