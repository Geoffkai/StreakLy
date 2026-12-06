// synthesised sound effects: short bell tones from sine partials, one palette for the whole app

export type EffectKind = "focusEnd" | "breakEnd" | "logged" | "dayCounted";

type Note = { at: number; freq: number; decay: number };
type Effect = { notes: Note[]; partials: number[]; gains: number[]; level: number };

const BELL_PARTIALS = [1, 2.76, 5.4];
const BELL_GAINS = [1, 0.3, 0.1];
const ATTACK = 0.008;
const SILENT = 0.0001; // exponential ramps can't reach 0

const E5 = 659.25;
const C5 = 523.25;
const A4 = 440;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;

// level is per note; overlapping tails add up, so each is set for a summed peak near 0.25
const EFFECTS: Record<EffectKind, Effect> = {
  focusEnd: {
    notes: [
      { at: 0, freq: E5, decay: 1.2 },
      { at: 0.18, freq: C5, decay: 1.2 },
      { at: 0.36, freq: A4, decay: 1.2 },
    ],
    partials: BELL_PARTIALS,
    gains: BELL_GAINS,
    level: 0.16,
  },
  breakEnd: {
    notes: [
      { at: 0, freq: C5, decay: 1 },
      { at: 0.16, freq: G5, decay: 1 },
    ],
    partials: BELL_PARTIALS,
    gains: BELL_GAINS,
    level: 0.17,
  },
  logged: {
    notes: [{ at: 0, freq: A5, decay: 0.4 }],
    partials: BELL_PARTIALS.slice(0, 2),
    gains: BELL_GAINS.slice(0, 2),
    level: 0.2,
  },
  dayCounted: {
    notes: [
      { at: 0, freq: C5, decay: 0.6 },
      { at: 0.08, freq: E5, decay: 0.6 },
      { at: 0.16, freq: G5, decay: 0.6 },
      { at: 0.24, freq: C6, decay: 1 },
    ],
    partials: BELL_PARTIALS,
    gains: BELL_GAINS,
    level: 0.13,
  },
};

// builds the effect starting at `when` and returns its length in seconds; works offline too
export function scheduleEffect(ctx: BaseAudioContext, destination: AudioNode, kind: EffectKind, when: number): number {
  const effect = EFFECTS[kind];
  let length = 0;
  for (const note of effect.notes) {
    const start = when + note.at;
    const end = start + ATTACK + note.decay;
    effect.partials.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = note.freq * ratio;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(effect.level * effect.gains[i], start + ATTACK);
      // higher partials die away sooner, as on a struck bell
      gain.gain.exponentialRampToValueAtTime(SILENT, start + ATTACK + note.decay / ratio ** 0.5);
      osc.connect(gain).connect(destination);
      osc.start(start);
      osc.stop(end);
    });
    length = Math.max(length, end - when);
  }
  return length;
}
