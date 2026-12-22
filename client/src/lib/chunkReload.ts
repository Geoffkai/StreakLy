// a tab left open across a deploy asks for page chunks that no longer exist: reload once to get the new build.
// A second failure within the window means the chunk is truly missing, so let the error surface instead of looping.
export const CHUNK_RELOAD_KEY = "streakly:chunk-reload";
const RELOAD_WINDOW_MS = 10_000;

export function shouldReloadForChunkError(
  lastReloadAt: number | null,
  now: number,
): boolean {
  return lastReloadAt === null || now - lastReloadAt >= RELOAD_WINDOW_MS;
}
