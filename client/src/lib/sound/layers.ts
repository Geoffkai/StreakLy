// pure buffer builders for the focus sounds: no Web Audio types, so they run in tests

export type Random = () => number;
export type LayerId = "brown" | "pink" | "rain" | "wind" | "ocean";
export const LAYER_IDS: readonly LayerId[] = ["brown", "pink", "rain", "wind", "ocean"];

// mulberry32: tiny seeded generator so buffers are reproducible
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function whiteNoise(length: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
  return data;
}

export function brownNoise(length: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    // each sample drifts a little from the one before
    last = (last + 0.02 * (random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return data;
}

// paul kellet's 7-coefficient pink filter over white noise
export function pinkNoise(length: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return data;
}

// sparse short noise bursts that decay quickly, on silence
export function rainDrops(length: number, sampleRate: number, random: Random): Float32Array {
  const data = new Float32Array(length);
  const dropsPerSecond = 30;
  const chance = dropsPerSecond / sampleRate;
  for (let start = 0; start < length; start++) {
    if (random() >= chance) continue;
    const amount = 0.15 + 0.85 * random() ** 2;
    const decay = (0.001 + 0.002 * random()) * sampleRate;
    const end = Math.min(length, start + Math.ceil(decay * 6));
    for (let i = start; i < end; i++) {
      data[i] += (random() * 2 - 1) * amount * Math.exp(-(i - start) / decay);
    }
  }
  return data;
}

// equal-power crossfade of the last fadeLength samples into the first, so the loop has no seam
export function loopSeam(data: Float32Array, fadeLength: number): Float32Array {
  if (!(fadeLength > 0) || fadeLength > data.length / 2) {
    throw new RangeError("fadeLength must be above 0 and at most half the data length");
  }
  const length = data.length - fadeLength;
  const out = data.slice(0, length);
  for (let i = 0; i < fadeLength; i++) {
    const angle = (i / fadeLength) * (Math.PI / 2);
    out[i] = data[i] * Math.sin(angle) + data[length + i] * Math.cos(angle);
  }
  return out;
}

export function rms(data: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
  return Math.sqrt(sum / data.length);
}

export function peak(data: Float32Array): number {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
  return max;
}

// scales in place to targetRms, then hard-limits so a stray spike can't clip
export function normalise(data: Float32Array, targetRms: number): Float32Array {
  const current = rms(data);
  const scale = current > 0 ? targetRms / current : 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(-0.99, Math.min(0.99, data[i] * scale));
  }
  return data;
}
