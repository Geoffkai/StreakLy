import { useEffect, useRef, useState, type RefObject } from "react";
import { CaretDownIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import SessionTimer from "./SessionTimer";
import PomodoroTimer from "./PomodoroTimer";
import FocusAudio from "./FocusAudio";
import ToggleRow from "./ToggleRow";
import { isSessionRunning, type NewSession, type Topic } from "./shared";

export type FocusMode = "timer" | "pomodoro";

type Props = {
  topicId: string;
  topic: Topic | undefined; // undefined if the topic was archived mid-session
  initialMode: FocusMode;
  hidden: boolean;
  notice: string; // e.g. "Stop or discard Limits first."
  fallbackFocus: RefObject<HTMLElement | null>; // where focus goes if the opener is gone
  onSave: (session: NewSession) => Promise<void>;
  onNotice: (message: string) => void;
  onMinimise: () => void;
  onClose: () => void;
};

// the night-theme focus screen; it stays mounted while minimised so a Pomodoro keeps counting
export default function FocusView({
  topicId,
  topic,
  initialMode,
  hidden,
  notice,
  fallbackFocus,
  onSave,
  onNotice,
  onMinimise,
  onClose,
}: Props) {
  const [mode, setMode] = useState<FocusMode>(initialMode);
  const [running, setRunning] = useState(isSessionRunning);
  const [shared, setShared] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // a real modal: showModal() traps focus and makes the page behind it inert
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || hidden) return;
    const opener = document.activeElement as HTMLElement | null;
    const fallback = fallbackFocus.current;
    dialog.showModal();
    return () => {
      dialog.close();
      // back to the button that opened it ("Start next…" or "Session running · Open timer")
      if (opener?.isConnected && opener !== document.body) opener.focus();
      else fallback?.focus();
    };
  }, [hidden, fallbackFocus]);

  // Escape closes the dialog natively; turn that into minimise (or close when nothing runs)
  function handleNativeClose() {
    if (dialogRef.current?.open || hidden) return; // we closed it ourselves
    if (running) onMinimise();
    else onClose();
  }

  const options = (
    <div className="divide-y divide-night-3 rounded-[20px] bg-night-2">
      <ToggleRow
        id="focus-share"
        icon={<ShareNetworkIcon />}
        label="Share to friends' feed"
        hint="Only friends see the sessions you share."
        checked={shared}
        onChange={setShared}
        night
      />
      <FocusAudio />
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="focus-heading"
      onClose={handleNativeClose}
      className="night m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-night p-0 text-moon backdrop:bg-night"
    >
      <div className="mx-auto max-w-xl px-4 pt-6 pb-10">
        <div className="flex items-center justify-between pb-3.5">
          <button
            type="button"
            aria-label={running ? "Minimise timer" : "Close timer"}
            onClick={running ? onMinimise : onClose}
            className="grid size-11 cursor-pointer place-items-center rounded-xl border border-night-3 bg-night-2 text-moon transition hover:bg-night-3"
          >
            <CaretDownIcon aria-hidden className="size-5" />
          </button>
          <h2 id="focus-heading" className="text-[15px] font-bold text-dusk">
            Focus session
          </h2>
          <span aria-hidden className="w-11" />
        </div>

        {/* switching modes mid-session would lose it, so it locks while running */}
        <div role="group" aria-label="Timer mode" className="grid grid-cols-2 gap-1 rounded-[14px] bg-night-2 p-1">
          {(["timer", "pomodoro"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              disabled={running}
              onClick={() => setMode(m)}
              className="min-h-11 cursor-pointer rounded-[10px] text-[15px] font-bold text-dusk transition aria-pressed:bg-moon aria-pressed:text-night disabled:cursor-not-allowed"
            >
              {m === "timer" ? "Timer" : "Pomodoro"}
            </button>
          ))}
        </div>

        <div role="status">
          {notice && (
            <p className="mt-4 rounded-xl bg-night-2 px-3.5 py-3 text-sm font-semibold text-moon">{notice}</p>
          )}
        </div>

        <div className="mt-7.5 mb-2 text-center">
          <p className="text-sm font-semibold text-dusk">{topic?.subject_name}</p>
          <p className="mt-1 font-display text-[32px] leading-tight font-[750] tracking-[-0.02em] break-words text-moon">
            {topic?.topic_name ?? "Study session"}
          </p>
        </div>

        {mode === "timer" ? (
          <SessionTimer
            topicId={topicId}
            estimateSeconds={(topic?.estimated_hours ?? 0) * 3600}
            shared={shared}
            onSave={onSave}
            onRunningChange={setRunning}
            onDone={onClose}
          >
            {options}
          </SessionTimer>
        ) : (
          <PomodoroTimer
            topicId={topicId}
            topicName={topic?.topic_name ?? "this topic"}
            shared={shared}
            onSave={onSave}
            onRunningChange={setRunning}
            onNotice={onNotice}
            onDone={onClose}
          >
            {options}
          </PomodoroTimer>
        )}
      </div>
    </dialog>
  );
}
