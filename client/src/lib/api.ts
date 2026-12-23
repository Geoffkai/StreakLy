import { supabase } from "./supabase";
import { claimCounts } from "./listCount";

const API_URL = import.meta.env.VITE_API_URL;

// the last good GET reply per path, for this tab and this user only. A page you come back to can draw
// it at once and refresh behind it; any change (POST/PUT/PATCH/DELETE) empties it, since one write can
// move many totals (streak, progress, reports)
const replies = new Map<string, unknown>();
let repliesUser: string | undefined;
// goes up on every clear, so a GET that started before a write or a logout can't refill the cache
// with what it read before that change
let generation = 0;
// writes on their way, and how long a read waits for them: a stuck one must not block every page
const writing = new Set<Promise<unknown>>();
const MAX_WAIT_MS = 5000;

// pass the exact path string the page fetches, query included
export function cachedGet<T>(path: string): T | undefined {
  return replies.get(path) as T | undefined;
}

function clearApiCache() {
  replies.clear();
  generation++;
}

// another account (or none) on this tab: never show it the last one's data or list sizes
export function setCacheUser(userId: string | undefined) {
  claimCounts(userId);
  if (userId === repliesUser) return;
  clearApiCache();
  repliesUser = userId;
}

/**
 * Calls the StreakLy API with the user's token.
 *
 * A read waits for writes already on their way, so a page opened right after a save
 * doesn't load what was there before it.
 *
 * @returns The JSON body, or null for a 204 reply.
 * @throws An Error whose message is safe to show the user.
 */
//RequestInit = the options object fetch() takes (method, body, header...)
// T is the response type from the server contract (Json<XResponse>); null for a 204
export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const isRead = (options.method ?? "GET").toUpperCase() === "GET";
  if (isRead) {
    if (writing.size) {
      await Promise.race([Promise.allSettled(writing), new Promise((r) => setTimeout(r, MAX_WAIT_MS))]);
    }
    return send<T>(path, options, isRead);
  }
  const write = send<T>(path, options, isRead);
  writing.add(write);
  try {
    return await write;
  } finally {
    writing.delete(write);
  }
}

async function send<T>(path: string, options: RequestInit, isRead: boolean): Promise<T> {
  //Ask Supabase for the session on each call: it refreshes expired tokens
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  setCacheUser(data.session?.user.id);
  if (!isRead) clearApiCache(); // a GET that lands while this write is out must not be kept either
  const gen = generation;

  // a dropped connection or a non-JSON reply would otherwise show "Failed to fetch" to the user
  const offline = "Can't reach StreakLy. Check your connection and try again.";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        // no token (logged out): send nothing rather than "Bearer undefined"
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  } catch {
    if (isRead) replies.delete(path); // a failed refresh must not leave old data to draw next visit
    throw new Error(offline);
  } finally {
    // again after the write: a GET sent while it was in flight may have read the old rows
    if (!isRead) clearApiCache();
  }

  if (res.status === 204) return null as T;

  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    if (isRead) replies.delete(path);
    throw new Error(res.ok ? offline : (body?.message ?? "Something went wrong. Try again."));
  }
  if (isRead && gen === generation) replies.set(path, body);
  return body as T;
}
