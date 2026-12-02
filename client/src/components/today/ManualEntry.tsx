import React, { useState } from "react";
import { ShareNetworkIcon } from "@phosphor-icons/react";
import { ALERT, BTN_PRIMARY, BTN_QUIET, HEADING, INPUT, SHEET } from "../ui/classes";
import TopicSelect from "./TopicSelect";
import ToggleRow from "./ToggleRow";
import { toTimeInput, type NewSession, type Topic } from "./shared";

type Props = {
  topics: Topic[];
  defaultTopicId: string;
  today: string;
  onSave: (session: NewSession) => Promise<void>;
  onClose: () => void;
};

const CHIPS = [
  { label: "25m", minutes: 25 },
  { label: "50m", minutes: 50 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
];

// "14:30" -> minutes since midnight
function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// minutes since midnight -> "14:30" (wraps past midnight)
function fromMinutes(total: number) {
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

export default function ManualEntry({ topics, defaultTopicId, today, onSave, onClose }: Props) {
  // prefilled with "the last 30 minutes", so Log past session → Save is two taps (NFR_2)
  const [topicId, setTopicId] = useState(defaultTopicId);
  const [date, setDate] = useState(today);
  const [endTime, setEndTime] = useState(() => toTimeInput(new Date()));
  const [startTime, setStartTime] = useState(() =>
    fromMinutes(Math.max(0, toMinutes(toTimeInput(new Date())) - 30)),
  );
  const [shared, setShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [endError, setEndError] = useState("");
  const [error, setError] = useState("");

  const crossesMidnight = startTime !== "" && endTime !== "" && endTime < startTime;
  const minutes = startTime && endTime ? toMinutes(endTime) - toMinutes(startTime) : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setEndError("");
    setError("");
    // "2026-12-01T14:30" with no zone is read as local time
    const start = new Date(`${date}T${startTime}`);
    const end = new Date(`${date}T${endTime}`);
    if (end <= start) {
      setEndError("End time needs to be after the start time.");
      return;
    }
    if (end > new Date()) {
      setEndError("That session ends in the future. Pick a time that has already passed.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        topic_id: topicId,
        started_at: start.toISOString(),
        ended_at: end.toISOString(),
        local_date: date,
        is_shared: shared,
      });
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the session");
      setSaving(false);
    }
  }

  // the end's description: its error, then the midnight hint
  const endDescribedBy =
    [endError && "manual-end-error", crossesMidnight && "manual-midnight"].filter(Boolean).join(" ") ||
    undefined;

  return (
    <section
      aria-labelledby="manual-heading"
      className={`mt-4 ${SHEET} p-4`}
    >
      <h2 id="manual-heading" className={`${HEADING} text-[18px]`}>
        Log a past session
      </h2>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <TopicSelect id="manual-topic" label="Topic" topics={topics} value={topicId} onChange={setTopicId} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="manual-date" className="text-sm font-bold">
            Date
          </label>
          <input
            id="manual-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            required
            className={INPUT}
          />
        </div>

        {/* four equal columns: flex-wrap left "2h" alone on a second line at 320px */}
        <div role="group" aria-label="Length" className="grid grid-cols-4 gap-2">
          {/* each chip keeps the end time and moves the start back */}
          {CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={minutes === chip.minutes}
              onClick={() => setStartTime(fromMinutes(toMinutes(endTime) - chip.minutes))}
              className="min-h-11 min-w-0 cursor-pointer rounded-xl border border-line-2 bg-sheet px-2 text-sm font-bold text-ink transition hover:border-ink-2 aria-pressed:border-ember-deep aria-pressed:bg-ember-wash aria-pressed:text-ember-ink"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="manual-start" className="text-sm font-bold">
              Start time
            </label>
            <input
              id="manual-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
              className={INPUT}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="manual-end" className="text-sm font-bold">
              End time
            </label>
            <input
              id="manual-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              aria-invalid={endError ? true : undefined}
              aria-describedby={endDescribedBy}
              className={INPUT}
            />
          </div>
        </div>
        {(endError || crossesMidnight) && (
          <div className="-mt-2 flex flex-col gap-1 text-sm font-semibold">
            {endError && (
              <p id="manual-end-error" role="alert" className="text-danger">
                {endError}
              </p>
            )}
            {crossesMidnight && (
              <p id="manual-midnight" className="text-ink-2">
                Ends after midnight? Log it as two sessions.
              </p>
            )}
          </div>
        )}

        <div className="-mx-4 border-y border-line">
          <ToggleRow
            id="manual-share"
            icon={<ShareNetworkIcon />}
            label="Share to friends' feed"
            hint="Only friends see the sessions you share."
            checked={shared}
            onChange={setShared}
          />
        </div>
        {error && (
          <p role="alert" className={ALERT}>
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <button type="submit" aria-disabled={saving} className={`${BTN_PRIMARY} aria-disabled:opacity-60`}>
            {saving ? "Saving…" : "Save session"}
          </button>
          <button type="button" onClick={onClose} className={BTN_QUIET}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
