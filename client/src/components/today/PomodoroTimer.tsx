import { useEffect, useRef, useState, type ReactNode } from "react";
import { PlayIcon, SkipForwardIcon, StopIcon } from "@phosphor-icons/react";
import { formatDuration, toLocalDate } from "../../lib/dates";
import ConfirmDiscard from "./ConfirmDiscard";
import {
  BREAK_MS,
  FOCUS_MS,
  NIGHT_ALERT,
  NIGHT_PRIMARY,
  NIGHT_QUIET,
  clearPomodoro,
  formatClock,
  readPomodoro,
  savePomodoro,
  type NewSession,
} from "./shared";

const MIN_SAVE_MS = 60 * 1000; // a stopped block shorter than this isn't worth logging

type Phase = "idle" | "focus" | "break";

type Props = {
  topicId: string;
  topicName: string | undefined; // undefined if the topic was archived mid-session
  shared: boolean;
  onSave: (session: NewSession) => Promise<void>;
  onRunningChange: (running: boolean) => void;
  onNotice: (message: string) => void; // Today's status line, heard even while the timer is minimised
  onDone: () => void;
  children: ReactNode;
};

export default function PomodoroTimer({ topicId, topicName, shared, onSave, onRunningChange, onNotice, onDone, children }: Props) {
  // a pomodoro started before a refresh or a tab change picks up where it was
  const [phase, setPhase] = useState<Phase>(() => readPomodoro()?.phase ?? "idle");
  const [phaseStart, setPhaseStart] = useState(() => readPomodoro()?.phaseStart ?? 0);
  const [now, setNow] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // a focus block whose auto-save failed, kept so it can be retried
  const [unsaved, setUnsaved] = useState<NewSession | null>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  // an unsaved block counts as running, so closing the timer can't lose it
  useEffect(() => {
    onRunningChange(phase !== "idle" || unsaved !== null);
  }, [phase, unsaved, onRunningChange]);

  useEffect(() => {
    if (phase === "idle") return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - phaseStart < (phase === "focus" ? FOCUS_MS : BREAK_MS)) return;
      if (phase === "focus") {
        // a full focus block: log it, then the break starts where the block ended
        const start = new Date(phaseStart);
        const block: NewSession = {
          topic_id: topicId,
          started_at: start.toISOString(),
          ended_at: new Date(phaseStart + FOCUS_MS).toISOString(),
          local_date: toLocalDate(start),
          is_shared: shared,
        };
        onSave(block)
          .then(() => setMessage(`Logged: ${formatDuration(FOCUS_MS / 1000)} on ${topicName ?? "this topic"}. Break time.`))
          .catch((error) => {
            setError(error instanceof Error ? error.message : "Could not save the focus block");
            setUnsaved(block);
          });
        const breakStart = phaseStart + FOCUS_MS;
        savePomodoro({ topicId, topicName, phase: "break", phaseStart: breakStart });
        setPhase("break");
        setPhaseStart(breakStart);
      } else {
        clearPomodoro();
        setPhase("idle");
        const over = "Break over. Start the next focus block when you're ready.";
        setMessage(over);
        onNotice(over);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [phase, phaseStart, topicId, topicName, shared, onSave, onNotice]);

  function startFocus() {
    const t = Date.now();
    savePomodoro({ topicId, topicName, phase: "focus", phaseStart: t });
    setPhase("focus");
    setPhaseStart(t);
    setNow(t);
    setMessage("");
  }

  function endPomodoro() {
    clearPomodoro();
    setPhase("idle");
    primaryRef.current?.focus(); // the same button becomes Start focus
  }

  // stop mid-focus: keep the time done so far if it's at least a minute
  async function stopAndSave() {
    if (saving) return;
    const end = Date.now();
    if (end - phaseStart < MIN_SAVE_MS) {
      endPomodoro();
      setMessage("Under a minute, so it wasn't saved.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const start = new Date(phaseStart);
      await onSave({
        topic_id: topicId,
        started_at: start.toISOString(),
        ended_at: new Date(end).toISOString(),
        local_date: toLocalDate(start),
        is_shared: shared,
      });
      clearPomodoro();
      onDone();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the focus block");
      setSaving(false);
    }
  }

  async function retrySave() {
    if (!unsaved || saving) return;
    setSaving(true);
    try {
      await onSave(unsaved);
      setUnsaved(null);
      setError("");
      setMessage(`Logged: ${formatDuration(FOCUS_MS / 1000)} on ${topicName ?? "this topic"}.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the focus block");
    } finally {
      setSaving(false);
    }
  }

  const length = phase === "break" ? BREAK_MS : FOCUS_MS;
  const remaining = phase === "idle" ? length : Math.max(0, length - (now - phaseStart));
  const remainingSeconds = Math.ceil(remaining / 1000);

  return (
    <>
      {/* which part of the cycle is on; Focus is shown when idle because that's what starts next */}
      <p aria-hidden className="mt-5 flex flex-wrap justify-center gap-2 text-sm font-bold">
        <span className={`rounded-full px-3 py-1.5 ${phase !== "break" ? "bg-moon text-night" : "text-dusk"}`}>
          Focus 25 min
        </span>
        <span className={`rounded-full px-3 py-1.5 ${phase === "break" ? "bg-moon text-night" : "text-dusk"}`}>
          Break 5 min
        </span>
      </p>
      {phase !== "idle" && (
        <p className="sr-only">Phase: {phase === "focus" ? "Focus 25 min" : "Break 5 min"}</p>
      )}

      <div className="mt-4.5 text-center">
        <div role="timer" className="font-ui text-[clamp(56px,18vw,88px)] leading-none font-bold tabular-nums text-moon desk:text-[112px]">
          {formatClock(remainingSeconds)}
        </div>
        <p className="mt-1.5 text-sm font-semibold text-dusk">
          {phase === "idle" && "25 minutes of focus, then a 5-minute break"}
          {phase === "focus" && "left in this focus block. It saves itself at the end."}
          {phase === "break" && "left in your break"}
        </p>
      </div>

      <div role="status" className="mt-4">
        {message && (
          <p className="rounded-xl bg-night-2 px-3.5 py-3 text-sm font-semibold break-words text-moon">{message}</p>
        )}
      </div>
      {error && (
        <div role="alert" className={`mt-4 flex flex-col gap-3 ${NIGHT_ALERT}`}>
          <p>{error}</p>
          {unsaved && (
            <button type="button" aria-disabled={saving} onClick={retrySave} className={`self-start ${NIGHT_QUIET}`}>
              {saving ? "Saving…" : "Retry save"}
            </button>
          )}
        </div>
      )}

      <div className="mt-6 mb-4">
        {/* one button for every phase, so focus stays on it when the phase changes */}
        <button
          ref={primaryRef}
          type="button"
          aria-disabled={phase === "focus" && saving}
          onClick={phase === "focus" ? stopAndSave : startFocus}
          className={NIGHT_PRIMARY}
        >
          {phase === "idle" && (
            <>
              <PlayIcon aria-hidden className="size-5" />
              Start focus
            </>
          )}
          {phase === "focus" && (
            <>
              <StopIcon aria-hidden className="size-5" />
              {saving ? "Saving…" : "Stop & save"}
            </>
          )}
          {phase === "break" && (
            <>
              <SkipForwardIcon aria-hidden className="size-5" />
              Skip break
            </>
          )}
        </button>
      </div>

      {children}

      {phase === "focus" && (
        <ConfirmDiscard
          label="Discard focus block"
          question="Discard this focus block? It won't be saved."
          onConfirm={endPomodoro}
        />
      )}
      {phase === "break" && (
        <button
          type="button"
          onClick={endPomodoro}
          className="mx-auto mt-3.5 flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-dusk transition hover:text-moon"
        >
          <StopIcon aria-hidden className="size-5" />
          End pomodoro
        </button>
      )}
    </>
  );
}
