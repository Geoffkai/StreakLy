let sent = false;

/** Wakes the sleeping free-tier API while a visitor is still on a logged-out page; once per page load. */
export function wakeApi() {
  if (sent) return;
  sent = true;
  // not apiFetch: no token to send, and a failure is nobody's concern yet
  fetch(`${import.meta.env.VITE_API_URL}/health`).catch(() => {});
}
