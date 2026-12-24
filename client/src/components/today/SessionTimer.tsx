import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { PlayIcon, StopIcon } from "@phosphor-icons/react";
import { formatDuration, toLocalDate } from "../../lib/dates";
import ConfirmDiscard from "./ConfirmDiscard";
import {
  NIGHT_ALERT,
  NIGHT_PRIMARY,
  NIGHT_QUIET,
  clearRunningTimer,
  formatClock,
  isOvernight,
  readRunningTimer,
  saveRunningTimer,
  toTimeInput,
  type NewSession,
} from "./shared";

type Props = {
  topicId: string;
  topicName: string | undefined; // undefined if the topic was archived mid-session
  estimateSeconds: number;
  shared: boolean;
  onSave: (session: NewSession) => Promise<void>;
  onRunningChange: (running: boolean) => void;
  onDone: () => void;
  children: ReactNode; // the share/audio options, shown between the controls and Discard
};

// the overnight question suggests an hour of study as the end time
function suggestedEnd(startedAt: string) {
  return toTimeInput(new Date(Date.parse(startedAt) + 60 * 60 * 1000));
}

/** Stopwatch for one study session. The start time lives in localStorage, so a refresh keeps it running. */
export default function SessionTimer({ topicId, topicName, estimateSeconds, shared, onSave, onRunningChange, onDone, children }: Props) {
  // a timer started before a refresh picks up where it was
  const [startedAt, setStartedAt] = useState<string | null>(
    () => readRunningTimer()?.startedAt ?? null,
  );
  // a timer reopened after more than 4 hours asks right away
  const [reviewing, setReviewing] = useState(() => startedAt !== null && isOvernight(startedAt));
  const [endTime, setEndTime] = useState(() => (startedAt ? suggestedEnd(startedAt) : ""));
  const [endError, setEndError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  // computed from the start time, so a throttled background tab still shows the right time
  const elapsed = startedAt ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000)) : 0;

  function handleStart() {
    const start = new Date();
    saveRunningTimer({ topicId, topicName, startedAt: start.toISOString() });
    setStartedAt(start.toISOString());
    setNow(start.getTime());
    onRunningChange(true);
  }

  async function save(end: Date) {
    if (!startedAt || saving) return;
    // stopped in another tab since: saving again would count the same time twice
    if (readRunningTimer()?.startedAt !== startedAt) {
      setStartedAt(null);
      setReviewing(false);
      onRunningChange(false);
      setError("This session was already ended in another tab.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({
        topic_id: topicId,
        started_at: startedAt,
        ended_at: end.toISOString(),
        local_date: toLocalDate(new Date(startedAt)), // the day it started on
        is_shared: shared,
      });
      clearRunningTimer();
      onDone();
    } catch (error) {
      // the timer keeps running, so nothing is lost if saving failed
      setError(error instanceof Error ? error.message : "Could not save the session");
      setSaving(false);
    }
  }

  function handleStop() {
    if (!startedAt || saving) return;
    if (isOvernight(startedAt)) {
      setEndTime(suggestedEnd(startedAt));
      setReviewing(true);
      return;
    }
    save(new Date());
  }

  function handleChosenEnd(e: React.FormEvent) {
    e.preventDefault();
    if (!startedAt) return;
    setEndError("");
    // the first time after the start that shows this clock time (it may be the next day)
    const start = new Date(startedAt);
    const [h, m] = endTime.split(":").map(Number);
    const end = new Date(start);
    end.setHours(h, m, 0, 0);
    if (end <= start) end.setDate(end.getDate() + 1);
    if (end > new Date()) {
      setEndError("That time hasn't happened yet. Pick a time that has passed.");
      return;
    }
    save(end);
  }

  function handleDiscard() {
    clearRunningTimer();
    setStartedAt(null);
    setReviewing(false);
    setError("");
    onRunningChange(false);
    primaryRef.current?.focus(); // the same button becomes Start
  }

  // the estimate as at most 6 squares (one row on a 320px phone): 15 min each, or bigger 15-min multiples
  const estimateMinutes = estimateSeconds / 60;
  const unit = Math.max(15, Math.ceil(estimateMinutes / 6 / 15) * 15);
  const cellCount = Math.ceil(estimateMinutes / unit);
  const elapsedMinutes = elapsed / 60;

  return (
    <>
      <div className="mt-4.5 text-center">
        {/* clamped so "1:02:34" fits a 320px phone and still reads big on a wide one */}
        <div role="timer" className="font-ui text-[clamp(56px,18vw,88px)] leading-none font-bold tabular-nums text-moon desk:text-[112px]">
          {formatClock(elapsed)}
        </div>
        {estimateSeconds > 0 && (
          <p className="mt-1.5 text-sm font-semibold text-dusk">
            of {formatDuration(estimateSeconds)} estimate
          </p>
        )}
      </div>

      {cellCount > 0 && (
        <>
          <div
            role="img"
            aria-label={`${formatDuration(elapsed)} of a ${formatDuration(estimateSeconds)} estimate`}
            className="mt-5.5 mb-1.5 flex flex-wrap justify-center gap-2"
          >
            {Array.from({ length: cellCount }, (_, i) => {
              const fill = Math.min(1, Math.max(0, (elapsedMinutes - i * unit) / unit));
              return (
                <span key={i} className="relative block size-9 rounded-[25%] border-[1.5px] border-dashed border-dusk">
                  <span
                    className="absolute -inset-[1.5px] rounded-[inherit] bg-ember-night"
                    style={{ clipPath: `inset(${(1 - fill) * 100}% 0 0 0)` }}
                  />
                </span>
              );
            })}
          </div>
          <p className="text-center text-[12.5px] font-semibold text-dusk">
            Each square is {unit} minutes of your estimate
          </p>
        </>
      )}

      {reviewing && startedAt ? (
        <form
          onSubmit={handleChosenEnd}
          aria-labelledby="overnight-heading"
          className="mt-6 mb-4 flex flex-col gap-3 rounded-[20px] bg-night-2 p-4.5"
        >
          <h3 id="overnight-heading" className="font-display text-xl font-[750] tracking-[-0.02em] text-moon">
            Were you studying the whole time?
          </h3>
          <p className="-mt-1 text-sm font-medium break-words text-dusk">
            This timer started{" "}
            {new Date(startedAt).toLocaleString(undefined, {
              weekday: "short",
              hour: "numeric",
              minute: "2-digit",
            })}
            , {formatDuration(elapsed)} ago.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="overnight-end" className="text-sm font-bold text-moon">
              When did you stop?
            </label>
            <input
              id="overnight-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              autoFocus
              aria-invalid={endError ? true : undefined}
              aria-describedby={endError ? "overnight-end-error" : undefined}
              className="min-h-13 w-full min-w-0 rounded-xl border-[1.5px] border-dusk bg-night px-3.5 text-base font-medium text-moon scheme-dark focus:border-ember-night focus:outline-hidden"
            />
            {endError && (
              <p id="overnight-end-error" role="alert" className="text-sm font-semibold text-ember-night">
                {endError}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className={NIGHT_ALERT}>
              {error}
            </p>
          )}
          <button type="submit" aria-disabled={saving} className={NIGHT_PRIMARY}>
            {saving ? "Saving…" : "Save with this end time"}
          </button>
          <button
            type="button"
            aria-disabled={saving}
            onClick={() => save(new Date())}
            className={NIGHT_QUIET}
          >
            Save as is
          </button>
        </form>
      ) : (
        <>
          {error && (
            <p role="alert" className={`mt-4 ${NIGHT_ALERT}`}>
              {error}
            </p>
          )}
          <div className="mt-6 mb-4">
            {/* one button that turns from Start into Stop, so focus has somewhere to stay */}
            <button
              ref={primaryRef}
              type="button"
              aria-disabled={saving}
              onClick={startedAt ? handleStop : handleStart}
              className={NIGHT_PRIMARY}
            >
              {startedAt ? (
                <>
                  <StopIcon aria-hidden className="size-5" />
                  {saving ? "Saving…" : "Stop & save"}
                </>
              ) : (
                <>
                  <PlayIcon aria-hidden className="size-5" />
                  Start
                </>
              )}
            </button>
          </div>
        </>
      )}

      {children}

      {startedAt && (
        <ConfirmDiscard
          label="Discard session"
          question="Discard this session? It won't be saved."
          onConfirm={handleDiscard}
        />
      )}
    </>
  );
}
