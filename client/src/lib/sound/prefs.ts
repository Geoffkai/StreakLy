// saved focus-sound preferences: parsed defensively because localStorage is user-editable

import { LAYER_IDS, type LayerId } from "./layers";
import { parseSpotifyLink, type SpotifyItem } from "./spotify";

export type PresetId = "deep-brown" | "rainy-desk" | "night-wind";

export type SoundPrefs = {
  layers: Record<LayerId, number>;
  master: number;
  effects: boolean;
  spotify: SpotifyItem | null;
};

export const PREFS_KEY = "streakly.sound";

// frozen so a stray mutation fails loudly; parsePrefs hands out fresh copies
export const DEFAULT_PREFS: Readonly<SoundPrefs> = Object.freeze({
  layers: Object.freeze({ brown: 0.6, pink: 0, rain: 0, wind: 0, ocean: 0 }),
  master: 0.7,
  effects: true,
  spotify: null,
});

function freshDefaults(): SoundPrefs {
  return { ...DEFAULT_PREFS, layers: { ...DEFAULT_PREFS.layers } };
}

function mix(partial: Partial<Record<LayerId, number>>): Readonly<Record<LayerId, number>> {
  return Object.freeze({ brown: 0, pink: 0, rain: 0, wind: 0, ocean: 0, ...partial });
}

export const PRESETS: readonly Readonly<{ id: PresetId; label: string; layers: Readonly<Record<LayerId, number>> }>[] =
  Object.freeze([
    Object.freeze({ id: "deep-brown" as const, label: "Deep brown", layers: mix({ brown: 0.6 }) }),
    Object.freeze({ id: "rainy-desk" as const, label: "Rainy desk", layers: mix({ rain: 0.6, pink: 0.2 }) }),
    Object.freeze({ id: "night-wind" as const, label: "Night wind", layers: mix({ wind: 0.59, ocean: 0.22 }) }),
  ]);

function level(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function spotifyItem(value: unknown): SpotifyItem | null {
  if (typeof value !== "object" || value === null) return null;
  const { type, id } = value as Record<string, unknown>;
  if (typeof type !== "string" || typeof id !== "string") return null;
  // same rules as a pasted link
  return parseSpotifyLink(`spotify:${type}:${id}`);
}

export function parsePrefs(raw: string | null): SoundPrefs {
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return freshDefaults();
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return freshDefaults();
  const obj = data as Record<string, unknown>;
  const stored =
    typeof obj.layers === "object" && obj.layers !== null ? (obj.layers as Record<string, unknown>) : {};
  const layers = { ...DEFAULT_PREFS.layers };
  for (const id of LAYER_IDS) layers[id] = level(stored[id], DEFAULT_PREFS.layers[id]);
  return {
    layers,
    master: level(obj.master, DEFAULT_PREFS.master),
    effects: typeof obj.effects === "boolean" ? obj.effects : DEFAULT_PREFS.effects,
    spotify: spotifyItem(obj.spotify),
  };
}

export function readPrefs(): SoundPrefs {
  try {
    return parsePrefs(localStorage.getItem(PREFS_KEY));
  } catch {
    return freshDefaults(); // storage blocked: run with defaults
  }
}

export function writePrefs(prefs: SoundPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // storage full or blocked: prefs just won't persist
  }
}

export function matchingPreset(layers: Record<LayerId, number>): PresetId | null {
  const hit = PRESETS.find((p) => LAYER_IDS.every((id) => p.layers[id] === layers[id]));
  return hit ? hit.id : null;
}
