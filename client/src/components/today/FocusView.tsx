import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { CaretDownIcon, PictureInPictureIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import SessionTimer from "./SessionTimer";
import PomodoroTimer from "./PomodoroTimer";
import FocusAudio from "./FocusAudio";
import ToggleRow from "./ToggleRow";
import NotesLink from "../topics/NotesLink";
import { setAmbientOn, setFocusScreenOpen } from "../../lib/sound/engine";
import { subjectDot } from "../ui/subjectColor";
import { NIGHT_QUIET, isSessionRunning, subscribeSession, type NewSession, type Topic } from "./shared";
import { closeMiniTimer, getWindow, miniTimerSupported, openMiniTimer, subscribe } from "../../lib/miniTimer";
import { useThemeColor } from "../../lib/useThemeColor";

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
  // not `running`: an unsaved Pomodoro block counts there, but has no clock to float
  const ticking = useSyncExternalStore(subscribeSession, isSessionRunning);
  const floating = useSyncExternalStore(subscribe, getWindow) !== null;
  // night status bar while the full-screen timer is showing
  useThemeColor("#16142a", !hidden);

  // a real modal: showModal() traps focus and makes the page behind it inert
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || hidden) return;
    const opener = document.activeElement as HTMLElement | null;
    const fallback = fallbackFocus.current;
    dialog.showModal();
    return () => {
      dialog.close();
      // back to the button that opened it ("Start session" or "Session running · Open timer")
      if (opener?.isConnected && opener !== document.body) opener.focus();
      else fallback?.focus();
    };
  }, [hidden, fallbackFocus]);

  // the sound engine needs to know when this screen is visible
  useEffect(() => {
    setFocusScreenOpen(!hidden);
  }, [hidden]);

  // closing the screen with nothing running stops the focus sounds; a running session keeps them
  useEffect(
    () => () => {
      setFocusScreenOpen(false);
      if (!isSessionRunning()) setAmbientOn(false);
    },
    [],
  );

  // Escape closes the dialog natively; turn that into minimise (or close when nothing runs)
  function handleNativeClose() {
    if (dialogRef.current?.open || hidden) return; // we closed it ourselves
    if (running) onMinimise();
    else onClose();
  }

  const options = (
    <>
      {ticking && miniTimerSupported() && (
        <button
          type="button"
          onClick={floating ? closeMiniTimer : openMiniTimer}
          className={`mb-4 w-full ${NIGHT_QUIET}`}
        >
          <PictureInPictureIcon aria-hidden className="size-5" />
          {floating ? "Close floating timer" : "Float timer"}
        </button>
      )}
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
    </>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="focus-heading"
      onClose={handleNativeClose}
      // never wider than the screen: max-w-[100vw] plus border-box padding inside
      className="night m-0 box-border h-dvh max-h-none w-full max-w-[100vw] overflow-y-auto border-0 bg-night p-0 text-moon backdrop:bg-night"
    >
      <div className="mx-auto box-border w-full max-w-xl px-4 pt-5 pb-10 desk:max-w-2xl desk:pt-12">
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 pb-4">
          <button
            type="button"
            aria-label={running ? "Minimise timer" : "Close timer"}
            onClick={running ? onMinimise : onClose}
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-night-3 bg-night-2 text-moon transition hover:bg-night-3"
          >
            <CaretDownIcon aria-hidden className="size-5" />
          </button>
          <h2 id="focus-heading" className="text-center text-[13px] font-bold tracking-[0.12em] text-dusk uppercase">
            Focus session
          </h2>
          <span aria-hidden />
        </div>

        {/* switching modes mid-session would lose it, so it locks while running */}
        <div role="group" aria-label="Timer mode" className="grid grid-cols-2 gap-1 rounded-full bg-night-2 p-1">
          {(["timer", "pomodoro"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              disabled={running}
              onClick={() => setMode(m)}
              className="min-h-11 min-w-0 cursor-pointer rounded-full px-2 text-[15px] font-bold text-dusk transition aria-pressed:bg-moon aria-pressed:text-night disabled:cursor-not-allowed"
            >
              {m === "timer" ? "Timer" : "Pomodoro"}
            </button>
          ))}
        </div>

        <div role="status">
          {notice && (
            <p className="mt-4 rounded-xl bg-night-2 px-3.5 py-3 text-sm font-semibold break-words text-moon">{notice}</p>
          )}
        </div>

        <div className="mt-6 mb-2 text-center">
          {topic && (
            <p className="text-sm font-semibold break-words text-dusk">
              <span
                aria-hidden
                className={`mr-1.5 inline-block size-2 rounded-full align-[0.05em] ${subjectDot(topic.subject_id)}`}
              />
              {topic.subject_name}
            </p>
          )}
          <p className="mt-1 font-display text-[clamp(26px,8vw,32px)] leading-tight font-[750] tracking-[-0.02em] break-words text-moon">
            {topic?.topic_name ?? "Study session"}
          </p>
          {topic && (
            <NotesLink url={topic.study_url} topicName={topic.topic_name} className="mt-1 text-ember-night" />
          )}
          {topic?.next_note && (
            <p className="mt-2 text-[15px] font-medium break-words text-moon">
              <span className="font-bold">Your note:</span> {topic.next_note}
            </p>
          )}
        </div>

        {mode === "timer" ? (
          <SessionTimer
            topicId={topicId}
            topicName={topic?.topic_name}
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
            topicName={topic?.topic_name}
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
