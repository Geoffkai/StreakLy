/**
 * Turns what a student typed or what the API sent into a link that is safe to open.
 *
 * @returns The full http(s) address, or null for anything else ("javascript:", a file path, a typo).
 */
export function toStudyUrl(value: string | null | undefined): string | null {
  const typed = value?.trim();
  if (!typed) return null;
  // "drive.google.com/x" is how people type a link; "localhost:80" and "mailto:x" already have a scheme-like part
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // a password in a link would be saved in plain text
  if (url.username || url.password) return null;
  if (!url.hostname.includes(".")) return null;
  return url.href.length <= 2048 ? url.href : null;
}
