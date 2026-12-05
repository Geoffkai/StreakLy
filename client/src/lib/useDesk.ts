import { useSyncExternalStore } from "react";

// same query as the `desk` variant in index.css, so JS and CSS agree on what a laptop is;
// touch devices (iPad Pro included) report pointer: coarse and stay false
const DESK_QUERY = "(min-width: 64rem) and (hover: hover) and (pointer: fine)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(DESK_QUERY).matches;
}

// no window on the server: render the phone layout, which is also what touch devices get
function getServerSnapshot() {
  return false;
}

/** True on a laptop or desktop. For JS that must match the CSS `desk:` variant. */
export function useDesk() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
