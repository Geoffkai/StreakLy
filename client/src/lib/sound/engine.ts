// the sound engine: one module-level audio graph, so focus sounds survive route changes and strictmode remounts

import { readPomodoro, subscribeSession } from "../../components/today/shared";
import { nextEnd } from "./chimeSchedule";
import { scheduleEffect, type EffectKind } from "./effects";
import { brownNoise, LAYER_IDS, loopSeam, normalise, pinkNoise, rainDrops, type LayerId } from "./layers";
import { PRESETS, readPrefs, writePrefs, type PresetId, type SoundPrefs } from "./prefs";
import type { SpotifyItem } from "./spotify";

export type SoundSnapshot = { ambientOn: boolean; prefs: SoundPrefs; spotifyPlaying: boolean; onBreak: boolean };

declare global {
  interface Window {
    __streaklySound?: { effects: EffectKind[]; state: () => AudioContextState | "none"; ambientOn: () => boolean };
  }
}

const LAYER_RMS = 0.25;
const DROPS_RMS = 0.032; // drops are sparse, so a low rms still leaves peaks near 0.6
const SEAM_SECONDS = 0.5;
// with the default mix (brown 0.6, volume 0.7) this lands near -30 dBFS rms, the old brown loop's level
const AMBIENT_LEVEL = 0.7;
const BREAK_LEVEL = 0.4;
const DUCK_LEVEL = 0.5; // -6 dB
// setTargetAtTime gets ~95% of the way in three time constants
const FADE_IN = 1.5 / 3;
const FADE_OUT = 0.5 / 3;
const SLIDER = 0.05;
const DUCK_RECOVER = 1 / 3;
const STOP_AFTER_FADE_MS = 1000;
// short grace before suspending, so a save that answers a click still finds the context running
const IDLE_SUSPEND_MS = 5000;
// an effect still waiting on resume() this long after its moment has missed it and is dropped
const LATE_GRACE_MS = 2000;
// the embed's pause is a postMessage and lands a moment later; an immediate effect waits for it
const SPOTIFY_PAUSE_LAG_MS = 250;

// makeup gain after each layer's filters so equal slider values measure about equally loud (rms, by ear in task 9)
const LAYER_TRIM: Record<LayerId, number> = { brown: 1, pink: 1, rain: 1.4, wind: 2.78, ocean: 2.13 };
// the compressor adds its own makeup gain (~+1.5 dB measured in chromium); this takes it back off
const MASTER_TRIM = 0.84;

type Layer = { gain: GainNode; play: () => AudioScheduledSourceNode[] };
type Graph = {
  ctx: AudioContext;
  ambientBus: GainNode;
  duck: GainNode;
  effectsBus: GainNode;
  layers: Partial<Record<LayerId, Layer>>;
  sources: AudioScheduledSourceNode[] | null; // null while focus sounds are stopped
};

let graph: Graph | null = null;
let prefs: SoundPrefs = readPrefs();
let ambientOn = false;
let spotifyPlaying = false;
let onBreak = false;
let focusScreenOpen = false;
let spotify: { pause(): void } | null = null;
let effectsUntil = 0; // context time when the last effect has decayed
let generation = 0; // bumped to drop effects still waiting on resume()
let stopTimer: ReturnType<typeof setTimeout> | undefined;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const liveEffects = new Set<GainNode>();
const listeners = new Set<() => void>();
let snapshot = makeSnapshot();

function makeSnapshot(): SoundSnapshot {
  const copy: SoundPrefs = {
    ...prefs,
    layers: Object.freeze({ ...prefs.layers }),
    spotify: prefs.spotify && Object.freeze({ ...prefs.spotify }),
  };
  return Object.freeze({ ambientOn, prefs: Object.freeze(copy), spotifyPlaying, onBreak });
}

function emit() {
  snapshot = makeSnapshot();
  listeners.forEach((listener) => listener());
}

function savePrefs(next: SoundPrefs) {
  prefs = next;
  writePrefs(prefs);
}

// a destroyed embed may throw; that must never stop the chime
function pauseSpotify() {
  try {
    spotify?.pause();
  } catch {
    // ignore
  }
}

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function setSessionType(playback: boolean) {
  // ios: "ambient" obeys the silent switch; "playback" only while the user asked for continuous sound
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = playback ? "playback" : "ambient";
}

// ---- buffers and layer chains ----

function loopBuffer(ctx: BaseAudioContext, seconds: number, make: (length: number) => Float32Array, level = LAYER_RMS) {
  const fade = Math.round(SEAM_SECONDS * ctx.sampleRate);
  const data = normalise(loopSeam(make(Math.round(seconds * ctx.sampleRate) + fade), fade), level);
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buffer.getChannelData(0).set(data);
  return buffer;
}

function looping(ctx: BaseAudioContext, buffer: AudioBuffer, destination: AudioNode): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(destination);
  return source;
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q?: number): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  if (q !== undefined) node.Q.value = q;
  return node;
}

// slow oscillator added onto a param, so the movement is live rather than baked into the loop
function lfo(ctx: BaseAudioContext, rate: number, depth: number, target: AudioParam): OscillatorNode {
  const osc = ctx.createOscillator();
  osc.frequency.value = rate;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  osc.connect(amount).connect(target);
  return osc;
}

// builds a layer's buffers and filters once; the returned function makes fresh one-shot sources
function buildLayer(ctx: BaseAudioContext, id: LayerId, out: AudioNode): () => AudioScheduledSourceNode[] {
  const random = Math.random;
  switch (id) {
    case "brown": {
      const buffer = loopBuffer(ctx, 19, (n) => brownNoise(n, random));
      const highpass = filter(ctx, "highpass", 35); // dc and sub-bass would only drive the limiter
      highpass.connect(out);
      return () => [looping(ctx, buffer, highpass)];
    }
    case "pink": {
      const buffer = loopBuffer(ctx, 17, (n) => pinkNoise(n, random));
      const highpass = filter(ctx, "highpass", 40, 0.7); // same sub-bass cut as brown
      highpass.connect(out);
      return () => [looping(ctx, buffer, highpass)];
    }
    case "rain": {
      // bed and drops loop at 23 s and 17 s, which share no factor, so the pattern doesn't audibly repeat
      const bed = loopBuffer(ctx, 23, (n) => pinkNoise(n, random));
      const drops = loopBuffer(ctx, 17, (n) => rainDrops(n, ctx.sampleRate, random), DROPS_RMS);
      const highpass = filter(ctx, "highpass", 400);
      const lowpass = filter(ctx, "lowpass", 8000);
      highpass.connect(lowpass).connect(out);
      return () => [looping(ctx, bed, highpass), looping(ctx, drops, highpass)];
    }
    case "wind": {
      const buffer = loopBuffer(ctx, 19, (n) => brownNoise(n, random));
      const band = filter(ctx, "bandpass", 500, 0.8);
      const gusts = ctx.createGain();
      gusts.gain.value = 0.65;
      band.connect(gusts).connect(out);
      return () => [
        looping(ctx, buffer, band),
        lfo(ctx, 0.07, 250, band.frequency),
        lfo(ctx, 0.17, 100, band.frequency),
        lfo(ctx, 0.11, 0.35, gusts.gain),
      ];
    }
    case "ocean": {
      const buffer = loopBuffer(ctx, 21, (n) => pinkNoise(n, random));
      const highpass = filter(ctx, "highpass", 40, 0.7); // the swell would turn sub-bass into a slow thump
      const lowpass = filter(ctx, "lowpass", 900);
      const swell = ctx.createGain();
      swell.gain.value = 0.6;
      highpass.connect(lowpass).connect(swell).connect(out);
      return () => [looping(ctx, buffer, highpass), lfo(ctx, 0.1, 0.4, swell.gain)];
    }
  }
}

// ---- graph ----

function ensureGraph(): Graph {
  if (graph) return graph;
  const ctx = new AudioContext();
  // brick-wall safety only: levels are set so it normally never acts
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  // master is the shared sum; the volume pref scales only focus sounds, so a hidden slider can't silence chimes
  const master = ctx.createGain();
  master.gain.value = MASTER_TRIM;
  master.connect(limiter).connect(ctx.destination);
  const duck = ctx.createGain();
  duck.connect(master);
  const ambientBus = ctx.createGain();
  ambientBus.gain.value = 0;
  ambientBus.connect(duck);
  const effectsBus = ctx.createGain();
  effectsBus.connect(master);
  setSessionType(ambientOn);
  graph = { ctx, ambientBus, duck, effectsBus, layers: {}, sources: null };
  return graph;
}

function startAll(nodes: AudioScheduledSourceNode[]): AudioScheduledSourceNode[] {
  nodes.forEach((node) => node.start());
  return nodes;
}

function ensureLayer(g: Graph, id: LayerId) {
  if (g.layers[id]) return;
  const gain = g.ctx.createGain();
  gain.gain.value = 0;
  gain.connect(g.ambientBus);
  const layer = { gain, play: buildLayer(g.ctx, id, gain) };
  g.layers[id] = layer;
  if (g.sources) g.sources.push(...startAll(layer.play()));
}

// buffers are built only once a layer is first above 0
function ensureAudibleLayers(g: Graph) {
  for (const id of LAYER_IDS) if (prefs.layers[id] > 0) ensureLayer(g, id);
}

function setTarget(g: Graph, param: AudioParam, value: number, timeConstant: number) {
  param.setTargetAtTime(value, g.ctx.currentTime, timeConstant);
}

function applyLevels(g: Graph, busTimeConstant: number) {
  const bus = ambientOn ? AMBIENT_LEVEL * prefs.master ** 2 * (onBreak ? BREAK_LEVEL : 1) : 0;
  setTarget(g, g.ambientBus.gain, bus, busTimeConstant);
  for (const id of LAYER_IDS) {
    const layer = g.layers[id];
    // sliders map through v * v so equal steps sound like equal steps
    if (layer) setTarget(g, layer.gain.gain, prefs.layers[id] ** 2 * LAYER_TRIM[id], SLIDER);
  }
}

function startAmbient(g: Graph) {
  clearTimeout(stopTimer);
  if (!g.sources) {
    g.sources = [];
    for (const id of LAYER_IDS) {
      const layer = g.layers[id];
      if (layer) g.sources.push(...startAll(layer.play()));
    }
  }
  ensureAudibleLayers(g);
}

function stopAmbientAfterFade(g: Graph) {
  clearTimeout(stopTimer);
  stopTimer = setTimeout(() => {
    g.sources?.forEach((node) => node.stop());
    g.sources = null;
    scheduleIdleCheck();
  }, STOP_AFTER_FADE_MS);
}

// ---- running vs suspended ----

function needsRunning(g: Graph): boolean {
  return (
    ambientOn ||
    g.sources !== null ||
    g.ctx.currentTime < effectsUntil ||
    (prefs.effects && nextEnd(readPomodoro(), Date.now()) !== null) // keep the clock alive so the pomodoro chime can sound
  );
}

// suspend, don't close: no click and a cheap restart
function scheduleIdleCheck() {
  clearTimeout(idleTimer);
  const g = graph;
  if (!g) return;
  const tail = Math.max(0, effectsUntil - g.ctx.currentTime);
  idleTimer = setTimeout(() => {
    if (g.ctx.state === "running" && !needsRunning(g)) void g.ctx.suspend();
  }, IDLE_SUSPEND_MS + tail * 1000);
}

function resumeIfNeeded() {
  const g = graph;
  if (!g) return;
  if (g.ctx.state !== "running" && needsRunning(g)) void g.ctx.resume();
  scheduleIdleCheck();
}

// any click or key unlocks audio, so a later chime can play without a fresh gesture
function unlock() {
  const g = ensureGraph();
  if (g.ctx.state !== "running") void g.ctx.resume();
  scheduleIdleCheck();
}

if (typeof window !== "undefined") {
  // touch pointerdown isn't a user activation in chrome, and ios safari unlocks only on touchend or click
  for (const type of ["pointerdown", "keydown", "click", "touchend"]) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resumeIfNeeded();
  });
  subscribeSession(resumeIfNeeded);
  if (import.meta.env.DEV) {
    window.__streaklySound = {
      effects: [],
      state: () => graph?.ctx.state ?? "none",
      ambientOn: () => ambientOn,
    };
  }
}

// ---- public api ----

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): SoundSnapshot {
  return snapshot;
}

// turning on must happen inside a user-gesture handler, so the context may start
export function setAmbientOn(on: boolean): void {
  if (on === ambientOn) return;
  // built first: if the audio context can't be created, the state stays unchanged
  const g = on ? ensureGraph() : graph;
  ambientOn = on;
  if (on && g) {
    // the two never mix: focus sounds coming on pause the spotify embed
    if (spotifyPlaying) pauseSpotify();
    void g.ctx.resume();
    startAmbient(g);
    applyLevels(g, FADE_IN);
  } else if (g) {
    applyLevels(g, FADE_OUT);
    stopAmbientAfterFade(g);
  }
  setSessionType(on);
  emit();
  scheduleIdleCheck();
}

export function setLayer(id: LayerId, value: number): void {
  const level = clamp(value);
  savePrefs({ ...prefs, layers: { ...prefs.layers, [id]: level } });
  if (level > 0 && !ambientOn) return setAmbientOn(true);
  if (ambientOn && graph) {
    ensureAudibleLayers(graph);
    applyLevels(graph, SLIDER);
  }
  emit();
}

export function setMaster(value: number): void {
  savePrefs({ ...prefs, master: clamp(value) });
  if (ambientOn && graph) applyLevels(graph, SLIDER);
  emit();
}

export function applyPreset(id: PresetId): void {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return;
  savePrefs({ ...prefs, layers: { ...preset.layers } });
  if (!ambientOn) return setAmbientOn(true);
  if (graph) {
    ensureAudibleLayers(graph);
    applyLevels(graph, SLIDER);
  }
  emit();
}

export function setEffects(on: boolean): void {
  savePrefs({ ...prefs, effects: on });
  if (!on) {
    // also cuts delayed effects already queued on the audio clock or waiting on resume, so they never sound
    generation++;
    liveEffects.forEach((out) => out.disconnect());
    liveEffects.clear();
  }
  emit();
  scheduleIdleCheck();
}

export function setSpotify(item: SpotifyItem | null): void {
  savePrefs({ ...prefs, spotify: item && { ...item } });
  emit();
}

function scheduleOnClock(g: Graph, kind: EffectKind, delaySeconds: number) {
  const when = g.ctx.currentTime + delaySeconds;
  const out = g.ctx.createGain();
  out.connect(g.effectsBus);
  const length = scheduleEffect(g.ctx, out, kind, when);
  liveEffects.add(out);
  setTimeout(() => {
    liveEffects.delete(out);
    out.disconnect();
  }, (delaySeconds + length) * 1000);
  effectsUntil = Math.max(effectsUntil, when + length);
  if (kind === "focusEnd" || kind === "breakEnd") {
    const duck = g.duck.gain;
    duck.cancelScheduledValues(when);
    duck.setTargetAtTime(DUCK_LEVEL, when, 0.03);
    duck.setTargetAtTime(1, when + 0.4, DUCK_RECOVER);
  }
  // a delayed effect may meet a spotify that started playing after it was scheduled
  if (delaySeconds > 0) setTimeout(() => liveEffects.has(out) && spotifyPlaying && pauseSpotify(), delaySeconds * 1000);
  if (import.meta.env.DEV) {
    // log only effects that really sound: a queued one cut by setEffects(false) never appears
    const log = () => liveEffects.has(out) && window.__streaklySound?.effects.push(kind);
    if (delaySeconds > 0) setTimeout(log, delaySeconds * 1000);
    else log();
  }
  scheduleIdleCheck();
}

export function playEffect(kind: EffectKind, requestedDelayMs = 0): void {
  if (!prefs.effects) return;
  try {
    let delayMs = requestedDelayMs;
    // no overlap: an effect never sits on top of the spotify embed
    if (spotifyPlaying) {
      pauseSpotify();
      if (delayMs === 0) delayMs = SPOTIFY_PAUSE_LAG_MS;
    }
    const g = ensureGraph();
    if (g.ctx.state === "running") {
      // effects are checked here, at schedule time; a later switch-off disconnects the queued effect (setEffects)
      scheduleOnClock(g, kind, delayMs / 1000);
      return;
    }
    const requestedAt = Date.now();
    const requested = generation;
    // chrome may keep resume() pending until the next gesture; an effect that late is dropped, not played then
    g.ctx
      .resume()
      .then(() => {
        const waited = Date.now() - requestedAt;
        if (requested !== generation || !prefs.effects || waited > delayMs + LATE_GRACE_MS) return;
        // time spent waiting for resume counts towards the delay
        scheduleOnClock(g, kind, Math.max(0, delayMs - waited) / 1000);
      })
      .catch(() => {});
  } catch {
    // sound is optional; it must never break the caller
  }
}

export function setBreak(on: boolean): void {
  if (on === onBreak) return;
  onBreak = on;
  if (ambientOn && graph) applyLevels(graph, FADE_IN);
  emit();
}

export function setFocusScreenOpen(open: boolean): void {
  focusScreenOpen = open;
}

export function isFocusScreenOpen(): boolean {
  return focusScreenOpen;
}

export function registerSpotify(controller: { pause(): void } | null): void {
  spotify = controller;
  // an unmounted embed can't be playing
  if (!controller && spotifyPlaying) setSpotifyPlaying(false);
}

export function setSpotifyPlaying(playing: boolean): void {
  if (playing === spotifyPlaying) return;
  spotifyPlaying = playing;
  // spotify started: focus sounds fade out and stay off until the user turns them on again
  if (playing && ambientOn) return setAmbientOn(false);
  emit();
}

export function shutdown(): void {
  generation++;
  pauseSpotify();
  spotifyPlaying = false;
  onBreak = false;
  liveEffects.forEach((out) => out.disconnect());
  liveEffects.clear();
  ambientOn = false;
  setSessionType(false);
  if (graph) {
    applyLevels(graph, FADE_OUT);
    stopAmbientAfterFade(graph); // the idle check then suspends the context
  }
  emit();
}
