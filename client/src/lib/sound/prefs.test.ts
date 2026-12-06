import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, PRESETS, matchingPreset, parsePrefs } from "./prefs";

const ID = "37i9dQZF1DWZeKCadgRdKQ";

describe("parsePrefs", () => {
  it("falls back to defaults for missing or broken json", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("{not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("42")).toEqual(DEFAULT_PREFS);
  });

  it("hands out fresh copies so callers cannot corrupt the defaults", () => {
    const first = parsePrefs(null);
    expect(first).not.toBe(DEFAULT_PREFS);
    expect(first.layers).not.toBe(DEFAULT_PREFS.layers);
    first.layers.rain = 1;
    expect(parsePrefs(null).layers.rain).toBe(0);
    expect(parsePrefs("{not json").layers).not.toBe(first.layers);
    expect(DEFAULT_PREFS.layers.rain).toBe(0);
  });

  it("freezes the shared defaults and presets", () => {
    expect(Object.isFrozen(DEFAULT_PREFS)).toBe(true);
    expect(Object.isFrozen(DEFAULT_PREFS.layers)).toBe(true);
    expect(Object.isFrozen(PRESETS)).toBe(true);
    for (const p of PRESETS) {
      expect(Object.isFrozen(p)).toBe(true);
      expect(Object.isFrozen(p.layers)).toBe(true);
    }
  });

  it("clamps layer values and defaults non-numbers per layer", () => {
    const prefs = parsePrefs(JSON.stringify({ layers: { brown: 2, rain: -1, pink: "0.5", wind: 0.4 } }));
    expect(prefs.layers.brown).toBe(1);
    expect(prefs.layers.rain).toBe(0);
    expect(prefs.layers.pink).toBe(DEFAULT_PREFS.layers.pink);
    expect(prefs.layers.wind).toBe(0.4);
    expect(prefs.layers.ocean).toBe(DEFAULT_PREFS.layers.ocean);
  });

  it("clamps master and defaults non-numbers", () => {
    expect(parsePrefs(JSON.stringify({ master: 5 })).master).toBe(1);
    expect(parsePrefs(JSON.stringify({ master: "loud" })).master).toBe(DEFAULT_PREFS.master);
  });

  it("treats a non-boolean effects as the default", () => {
    expect(parsePrefs(JSON.stringify({ effects: "yes" })).effects).toBe(true);
    expect(parsePrefs(JSON.stringify({ effects: false })).effects).toBe(false);
  });

  it("keeps a valid spotify item and nulls an invalid one", () => {
    const ok = { type: "playlist", id: ID };
    expect(parsePrefs(JSON.stringify({ spotify: ok })).spotify).toEqual(ok);
    expect(parsePrefs(JSON.stringify({ spotify: { type: "show", id: ID } })).spotify).toBeNull();
    expect(parsePrefs(JSON.stringify({ spotify: { type: "track", id: "short" } })).spotify).toBeNull();
    expect(parsePrefs(JSON.stringify({ spotify: "spotify:track:x" })).spotify).toBeNull();
  });

  it("drops unknown keys", () => {
    const prefs = parsePrefs(JSON.stringify({ extra: 1, layers: { nope: 1 } }));
    expect(prefs).toEqual(DEFAULT_PREFS);
    expect("extra" in prefs).toBe(false);
    expect("nope" in prefs.layers).toBe(false);
  });
});

describe("PRESETS", () => {
  it("sit near the default level so a chip never jumps in loudness", () => {
    const byId = Object.fromEntries(PRESETS.map((p) => [p.id, p.layers]));
    expect(byId["deep-brown"]).toEqual({ brown: 0.6, pink: 0, rain: 0, wind: 0, ocean: 0 });
    expect(byId["rainy-desk"]).toEqual({ brown: 0, pink: 0.2, rain: 0.6, wind: 0, ocean: 0 });
    expect(byId["night-wind"]).toEqual({ brown: 0, pink: 0, rain: 0, wind: 0.59, ocean: 0.22 });
  });
});

describe("matchingPreset", () => {
  it("finds a preset by its exact mix", () => {
    expect(matchingPreset(PRESETS[1].layers)).toBe("rainy-desk");
  });

  it("returns null for a tweaked mix", () => {
    expect(matchingPreset({ ...PRESETS[1].layers, rain: 0.65 })).toBeNull();
  });
});
