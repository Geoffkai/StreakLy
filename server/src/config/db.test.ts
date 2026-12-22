import { afterEach, describe, expect, it, vi } from "vitest";
import { pool } from "./db";

describe("pool", () => {
  afterEach(() => vi.restoreAllMocks());

  it("has an error listener so an idle client error cannot crash node", () => {
    expect(pool.listenerCount("error")).toBeGreaterThanOrEqual(1);
  });

  it("logs an idle client error instead of throwing", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => pool.emit("error", new Error("idle client lost"))).not.toThrow();
    expect(spy).toHaveBeenCalled();
  });
});
