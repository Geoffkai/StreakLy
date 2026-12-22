import { describe, expect, it } from "vitest";
import { shouldReloadForChunkError } from "./chunkReload";

describe("shouldReloadForChunkError", () => {
  it("reloads when there was no earlier reload", () => {
    expect(shouldReloadForChunkError(null, 100_000)).toBe(true);
  });
  it("does not reload again 3 seconds after a reload", () => {
    expect(shouldReloadForChunkError(97_000, 100_000)).toBe(false);
  });
  it("reloads again 11 seconds after a reload", () => {
    expect(shouldReloadForChunkError(89_000, 100_000)).toBe(true);
  });
});
