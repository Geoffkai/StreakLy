import { expect, test } from "vitest";
import {
  brownNoise,
  LAYER_IDS,
  loopSeam,
  normalise,
  peak,
  pinkNoise,
  rainDrops,
  rms,
  seededRandom,
  whiteNoise,
} from "./layers";

const LENGTH = 48000 * 2;

function meanAbsDiff(data: Float32Array) {
  let sum = 0;
  for (let i = 1; i < data.length; i++) sum += Math.abs(data[i] - data[i - 1]);
  return sum / (data.length - 1);
}

function normalised(build: typeof whiteNoise, seed: number) {
  return normalise(build(LENGTH, seededRandom(seed)), 0.25);
}

for (const [name, build] of [
  ["white", whiteNoise],
  ["brown", brownNoise],
  ["pink", pinkNoise],
] as const) {
  test(`${name}: finite, normalised, under full scale`, () => {
    const data = normalise(build(LENGTH, seededRandom(1)), 0.25);
    expect(data.length).toBe(LENGTH);
    expect(data.every(Number.isFinite)).toBe(true);
    expect(rms(data)).toBeCloseTo(0.25, 1);
    expect(peak(data)).toBeLessThan(1);
  });
}

test("brown has more low-frequency energy than white (mean |diff| much smaller)", () => {
  const white = meanAbsDiff(normalised(whiteNoise, 1));
  const brown = meanAbsDiff(normalised(brownNoise, 1));
  expect(brown).toBeLessThan(white / 3);
});

test("pink sits between white and brown by mean |diff|", () => {
  const white = meanAbsDiff(normalised(whiteNoise, 1));
  const pink = meanAbsDiff(normalised(pinkNoise, 1));
  const brown = meanAbsDiff(normalised(brownNoise, 1));
  expect(pink).toBeLessThan(white);
  expect(pink).toBeGreaterThan(brown);
});

test("rainDrops is mostly silent with sparse transients", () => {
  const d = rainDrops(96000, 48000, seededRandom(2));
  expect(d.length).toBe(96000);
  expect(d.every(Number.isFinite)).toBe(true);
  const nonZero = d.filter((v) => Math.abs(v) > 1e-3).length / d.length;
  expect(nonZero).toBeGreaterThan(0.005);
  expect(nonZero).toBeLessThan(0.3);
});

test("rainDrops: about thirty drops a second, not sparse ticks", () => {
  const rate = 48000;
  const d = rainDrops(rate * 10, rate, seededRandom(3));
  // a burst is a run of samples above the floor; a gap of 5 ms of quiet ends it
  let bursts = 0;
  let quiet = rate;
  for (const v of d) {
    if (Math.abs(v) > 1e-3) {
      if (quiet > rate * 0.005) bursts++;
      quiet = 0;
    } else quiet++;
  }
  // overlapping drops merge into one burst: 12 a second counts about 10, 30 counts about 17
  expect(bursts / 10).toBeGreaterThan(14);
});

test("loopSeam: shorter by fadeLength, end flows into start", () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const out = loopSeam(brownNoise(96000, seededRandom(seed)), 2400);
    expect(out.length).toBe(96000 - 2400);
    // jump across the loop point is no bigger than twice a typical neighbouring-sample step
    expect(Math.abs(out[out.length - 1] - out[0])).toBeLessThanOrEqual(
      2 * meanAbsDiff(out),
    );
  }
});

test("loopSeam: crossfade is equal-power (level holds through the fade)", () => {
  const fade = 2400;
  const out = loopSeam(whiteNoise(96000, seededRandom(4)), fade);
  const inside = rms(out.slice(0, fade));
  const outside = rms(out.slice(fade));
  // a linear crossfade of uncorrelated noise dips about 1.8 dB, well past this
  expect(inside / outside).toBeGreaterThan(0.95);
  expect(inside / outside).toBeLessThan(1.05);
});

test("loopSeam rejects a fade that is empty or longer than half the data", () => {
  const data = whiteNoise(1000, seededRandom(1));
  expect(() => loopSeam(data, 0)).toThrow(RangeError);
  expect(() => loopSeam(data, -5)).toThrow(RangeError);
  expect(() => loopSeam(data, 501)).toThrow(RangeError);
  expect(loopSeam(data, 500).length).toBe(500);
});

test("normalise hard-limits to 0.99", () => {
  const spiky = new Float32Array(1000);
  spiky[10] = 1;
  expect(peak(normalise(spiky, 0.5))).toBeCloseTo(0.99, 5);
});

test("seededRandom is deterministic", () => {
  const a = seededRandom(7);
  const b = seededRandom(7);
  const seqA = Array.from({ length: 5 }, () => a());
  const seqB = Array.from({ length: 5 }, () => b());
  expect(seqA).toEqual(seqB);
  expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  expect(seededRandom(8)()).not.toBe(seqA[0]);
});

test("LAYER_IDS lists the five layers in order", () => {
  expect(LAYER_IDS).toEqual(["brown", "pink", "rain", "wind", "ocean"]);
});
