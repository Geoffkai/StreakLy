import React, { useRef, useState, type RefObject } from "react";
import { CameraIcon, CheckCircleIcon, XIcon } from "@phosphor-icons/react";
import { minutesProblem, prefillMinutes } from "../../lib/adjust";
import { formatDuration } from "../../lib/dates";
import { ALERT, BTN_PRIMARY, BTN_QUIET, ICON_BTN, INPUT, SHEET } from "../ui/classes";
import ProofButton from "../proof/ProofButton";
import type { Session } from "./shared";

export type Saved = {
  session: Session;
  streakBehind: boolean; // saved, but the streak couldn't be asked for again
  takeFocus: boolean; // this card replaces one that had the keyboard focus
};

type Props = {
  cardRef: RefObject<HTMLDivElement | null>;
  notice: string; // the timer's own message, e.g. "Break over…"
  saved: Saved | null;
  topicName: string;
  today: string;
  onAdjust: (session: Session, seconds: number) => Promise<void>;
  onAdjusting: (open: boolean) => void; // the form opened or closed
  onClose: () => void;
};

/**
 * What was just logged, with the optional "Adjust time" and "Add photo".
 * Always mounted, so screen readers hear "Logged…" and "Break over" even when the timer is minimised.
 */
export default function SavedCard({ cardRef, notice, saved, topicName, today, onAdjust, onAdjusting, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const session = saved?.session;

  return (
    <div ref={cardRef} className={notice || saved ? `mb-4 px-3.5 py-2 ${SHEET}` : ""}>
      <div className="flex items-start gap-1">
        {/* not atomic: a new line is read alone, without repeating the ones already heard */}
        <div role="status" aria-atomic="false" className="min-w-0 flex-1 text-sm font-semibold">
          {notice && (
            <p key="notice" className="py-3 break-words">
              {notice}
            </p>
          )}
          {session && (
            <p key={session.id} className="flex items-start gap-2 py-3">
              <CheckCircleIcon aria-hidden className="size-5 shrink-0 text-sage" />
              <span className="min-w-0 break-words">
                <span>
                  {`Logged: ${formatDuration(session.duration_seconds)} on ${topicName}.${session.local_date === today ? " Today counts." : ""}`}
                </span>
                {saved.streakBehind && <span> Your streak updates when you reload.</span>}
              </span>
            </p>
          )}
        </div>
        {session && (
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close saved session" className={`-mr-2 ${ICON_BTN}`}>
            <XIcon aria-hidden className="size-5" />
          </button>
        )}
      </div>
      {session && (
        <SavedActions
          key={session.id}
          session={session}
          takeFocus={saved.takeFocus}
          closeRef={closeRef}
          onAdjust={onAdjust}
          onAdjusting={onAdjusting}
        />
      )}
    </div>
  );
}

type ActionsProps = {
  session: Session;
  takeFocus: boolean;
  closeRef: RefObject<HTMLButtonElement | null>;
  onAdjust: Props["onAdjust"];
  onAdjusting: Props["onAdjusting"];
};

function SavedActions({ session, takeFocus, closeRef, onAdjust, onAdjusting }: ActionsProps) {
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofError, setProofError] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const adjustRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const max = prefillMinutes(session.duration_seconds);

  function openAdjust() {
    setTyped(String(max));
    setProblem("");
    setError("");
    setAdjusting(true);
    onAdjusting(true);
  }

  function closeAdjust() {
    if (saving) return;
    setAdjusting(false);
    adjustRef.current?.focus(); // the form took focus with it
    onAdjusting(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const found = minutesProblem(typed, max);
    setProblem(found);
    if (found) {
      inputRef.current?.focus();
      return;
    }
    const minutes = Number(typed);
    if (minutes === max) {
      closeAdjust();
      return;
    }
    setSaving(true);
    try {
      await onAdjust(session, minutes * 60);
      setAdjusting(false);
      // at 1 minute there is nothing left to shorten, so the Adjust button goes away
      (minutes >= 2 ? adjustRef : closeRef).current?.focus();
      onAdjusting(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not adjust the time");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pb-1.5">
      <div className="flex flex-wrap gap-2">
        {session.duration_seconds >= 120 && (
          <button
            ref={adjustRef}
            type="button"
            autoFocus={takeFocus}
            aria-expanded={adjusting}
            onClick={adjusting ? closeAdjust : openAdjust}
            className={`text-sm ${BTN_QUIET}`}
          >
            Adjust time
          </button>
        )}
        <ProofButton
          sessionId={session.id}
          onUploaded={setProofUrl}
          onError={setProofError}
          className={`text-sm ${BTN_QUIET}`}
        >
          {proofUrl ? (
            // alt="" because the text beside it already names the photo; a stale link hides instead of a broken icon
            <img
              key={proofUrl}
              src={proofUrl}
              alt=""
              loading="lazy"
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
              className="size-8 shrink-0 rounded-lg border border-line object-cover"
            />
          ) : (
            <CameraIcon aria-hidden className="size-5 shrink-0 text-ink-2" />
          )}
          {proofUrl ? "Replace photo" : "Add photo"}
        </ProofButton>
      </div>
      {proofError && (
        <p role="alert" className={`mt-2 ${ALERT}`}>
          {proofError}
        </p>
      )}

      {adjusting && (
        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
          <label htmlFor="adjust-minutes" className="text-sm font-bold">
            How much of this was study time?<span className="sr-only"> In minutes</span>
          </label>
          <div className="flex items-center gap-2">
            <div className="w-24">
              {/* text, not number: a number field hides what was typed when it isn't a number */}
              <input
                ref={inputRef}
                type="text"
                id="adjust-minutes"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? "adjust-problem adjust-hint" : "adjust-hint"}
                className={`${INPUT} tabular-nums`}
              />
            </div>
            <span aria-hidden className="text-sm font-semibold text-ink-2">
              min
            </span>
          </div>
          <p id="adjust-hint" className="text-[13px] font-medium text-ink-3">
            You can only make it shorter.
          </p>
          {problem && (
            <p id="adjust-problem" role="alert" className="text-sm font-semibold text-danger">
              {problem}
            </p>
          )}
          {error && (
            <p role="alert" className={ALERT}>
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" aria-disabled={saving} className={`${BTN_PRIMARY} px-3 aria-disabled:opacity-60`}>
              {saving ? "Saving…" : "Save time"}
            </button>
            <button type="button" onClick={closeAdjust} className={BTN_QUIET}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
