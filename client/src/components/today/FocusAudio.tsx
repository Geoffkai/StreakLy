import { useSyncExternalStore } from "react";
import { BellIcon, HeadphonesIcon } from "@phosphor-icons/react";
import SpotifyPicker from "./SpotifyPicker";
import ToggleRow from "./ToggleRow";
import {
  applyPreset,
  getSnapshot,
  setAmbientOn,
  setEffects,
  setLayer,
  setMaster,
  subscribe,
} from "../../lib/sound/engine";
import { LAYER_IDS, type LayerId } from "../../lib/sound/layers";
import { matchingPreset, PRESETS } from "../../lib/sound/prefs";

const LAYER_LABELS: Record<LayerId, string> = {
  brown: "Brown",
  pink: "Pink",
  rain: "Rain",
  wind: "Wind",
  ocean: "Ocean",
};

const SLIDER =
  "h-11 min-w-0 w-full cursor-pointer accent-ember-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-night";

function Slider({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
      <label htmlFor={id} className="text-[15px] font-semibold text-moon">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        aria-valuetext={`${Math.round(value * 100)}%`}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className={SLIDER}
      />
    </div>
  );
}

// controls only: focus-sound state lives in the engine, so a remount (mode switch) never stops them
export default function FocusAudio() {
  const { ambientOn, prefs } = useSyncExternalStore(subscribe, getSnapshot);
  const active = matchingPreset(prefs.layers);
  const silent = prefs.master === 0 || LAYER_IDS.every((id) => prefs.layers[id] === 0);

  return (
    <>
      <div>
        <ToggleRow
          id="focus-audio"
          icon={<HeadphonesIcon />}
          label="Focus sounds"
          hint="Generated, no lyrics"
          checked={ambientOn}
          onChange={setAmbientOn}
          night
        />
        {ambientOn && (
          <div className="px-4 pb-4">
            <div role="group" aria-label="Sound presets" className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active === preset.id}
                  onClick={() => applyPreset(preset.id)}
                  className="min-h-11 cursor-pointer rounded-full border border-night-3 bg-night px-4 text-sm font-bold text-moon transition hover:bg-night-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-night aria-pressed:border-moon aria-pressed:bg-moon aria-pressed:text-night"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Sound mix" className="mt-2">
              {LAYER_IDS.map((id) => (
                <Slider
                  key={id}
                  id={`focus-layer-${id}`}
                  label={LAYER_LABELS[id]}
                  value={prefs.layers[id]}
                  onChange={(v) => setLayer(id, v)}
                />
              ))}
              <Slider id="focus-volume" label="Volume" value={prefs.master} onChange={setMaster} />
            </div>
            {silent && <p className="mt-1 text-[12.5px] font-medium text-dusk">Raise a layer or the volume to hear it.</p>}
          </div>
        )}
      </div>
      <SpotifyPicker />
      <ToggleRow
        id="focus-effects"
        icon={<BellIcon />}
        label="Sound effects"
        hint="Chimes when a block ends"
        checked={prefs.effects}
        onChange={setEffects}
        night
      />
    </>
  );
}
