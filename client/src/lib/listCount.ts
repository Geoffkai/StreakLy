// how many rows a list had last time this tab saw it, so its skeleton reserves about the right height
const PREFIX = "streakly.count.";
const MAX = 8; // a long list only needs to fill the screen; rows past it grow the page below the fold

export function lastCount(key: string, fallback: number) {
  try {
    const saved = sessionStorage.getItem(PREFIX + key);
    return saved === null ? fallback : Math.min(Number(saved), MAX);
  } catch {
    return fallback; // storage blocked (private mode)
  }
}

// the counts belong to the account that saw them; a different account (or none) starts from the fallbacks
const OWNER = "streakly.countOwner";

export function claimCounts(userId: string | undefined) {
  try {
    if (sessionStorage.getItem(OWNER) === (userId ?? "")) return;
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
    }
    sessionStorage.setItem(OWNER, userId ?? "");
  } catch {
    // storage blocked: nothing was saved
  }
}

export function saveCount(key: string, count: number) {
  try {
    sessionStorage.setItem(PREFIX + key, String(count));
  } catch {
    // storage blocked: the fallback count is used next time
  }
}
