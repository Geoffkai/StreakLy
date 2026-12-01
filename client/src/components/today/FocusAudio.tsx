import { useEffect, useRef, useState } from "react";
import { HeadphonesIcon } from "@phosphor-icons/react";
import ToggleRow from "./ToggleRow";

// soft brown noise made in the browser, so there is no audio file to load
export default function FocusAudio() {
  const [on, setOn] = useState(false);
  const contextRef = useRef<AudioContext | null>(null);

  function start() {
    const context = new AudioContext();
    const length = context.sampleRate * 4; // a 4-second loop
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      // brown noise: each sample drifts a little from the one before
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    // tilt the samples so the end meets the start: no click where the loop repeats
    const drift = data[length - 1] - data[0];
    for (let i = 0; i < length; i++) data[i] -= (drift * i) / (length - 1);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0.15;
    source.connect(gain).connect(context.destination);
    source.start();
    contextRef.current = context;
  }

  function stop() {
    contextRef.current?.close();
    contextRef.current = null;
  }

  function toggle(next: boolean) {
    if (next) start();
    else stop();
    setOn(next);
  }

  // closing the timer screen stops the sound too
  useEffect(() => stop, []);

  return (
    <ToggleRow
      id="focus-audio"
      icon={<HeadphonesIcon />}
      label="Focus audio"
      hint="Soft brown noise"
      checked={on}
      onChange={toggle}
      night
    />
  );
}
