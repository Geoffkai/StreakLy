/**
 * Stops accepting requests, closes the db pool, then exits. Render sends
 * SIGTERM on deploy; if close hangs (open keep-alive sockets) we exit 1 after timeoutMs.
 */
export function shutdown(
  server: { close(cb: (err?: Error) => void): void },
  pool: { end(): Promise<void> },
  exit: (code: number) => void,
  timeoutMs = 10_000,
): void {
  const timer = setTimeout(() => exit(1), timeoutMs);
  timer.unref();
  server.close(async (err) => {
    clearTimeout(timer);
    if (err) {
      console.error("server close failed", err);
      return exit(1);
    }
    try {
      await pool.end();
      exit(0);
    } catch (e) {
      console.error("pool end failed", e);
      exit(1);
    }
  });
}
