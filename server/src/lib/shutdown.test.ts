import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shutdown } from "./shutdown";

describe("shutdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("closes the server, ends the pool, then exits 0", async () => {
    const order: string[] = [];
    const server = {
      close: (cb: (err?: Error) => void) => {
        order.push("close");
        cb();
      },
    };
    const pool = {
      end: vi.fn(async () => {
        order.push("end");
      }),
    };
    const exit = vi.fn();
    shutdown(server, pool, exit);
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual(["close", "end"]);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("exits 1 after the timeout when close never calls back", async () => {
    const server = { close: vi.fn() };
    const pool = { end: vi.fn(async () => {}) };
    const exit = vi.fn();
    shutdown(server, pool, exit, 5000);
    await vi.advanceTimersByTimeAsync(4999);
    expect(exit).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(pool.end).not.toHaveBeenCalled();
  });

  it("exits 1 when pool.end rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const server = { close: (cb: (err?: Error) => void) => cb() };
    const pool = { end: vi.fn(async () => Promise.reject(new Error("boom"))) };
    const exit = vi.fn();
    shutdown(server, pool, exit);
    await vi.advanceTimersByTimeAsync(0);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });
});
