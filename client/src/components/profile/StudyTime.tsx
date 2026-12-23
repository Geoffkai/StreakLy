import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useLocation } from "react-router";
import { CalendarPlusIcon, CheckCircleIcon, CheckIcon, DownloadSimpleIcon } from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import { googleCalendarUrl, icsFile, type Reminder } from "../../lib/reminder";
import type { Json, StudyTimeResponse } from "../../../../server/src/contract/api";
import { ALERT, BTN_PRIMARY, BTN_QUIET, FADE_IN, HEADING, INPUT, SHEET } from "../ui/classes";

const MAX_LENGTH = 100; // same limit as PATCH /me/study-time
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const NO_DAY = "Pick at least one day.";
const NO_TIME = "Pick a time.";

type Props = {
  value: string | null;
  onSaved: (value: string | null) => void;
};

/** Profile's "Study time": the saved cue, and a repeating reminder for the student's own calendar. */
export default function StudyTime({ value, onSaved }: Props) {
  // null until typed in, so a silent refresh updates an untouched field and never a typed one
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value ?? "";
  const cue = text.replace(/\s+/g, " ").trim(); // pasted text can hold tabs, which the API refuses
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [time, setTime] = useState("19:00");
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [problem, setProblem] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const daysRef = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();

  // this only mounts once the profile is loaded, so the section is there to scroll to
  useEffect(() => {
    if (hash !== "#study-time") return;
    headingRef.current?.scrollIntoView();
    headingRef.current?.focus({ preventScroll: true });
  }, [hash]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const typed = draft;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const data = await apiFetch<Json<StudyTimeResponse>>("/me/study-time", {
        method: "PATCH",
        body: JSON.stringify({ study_time: cue || null }),
      });
      const saved = data.profile.study_time;
      onSaved(saved);
      // keep anything typed while it was saving
      setDraft((current) => (current === typed ? null : current));
      setStatus(saved ? "Saved." : value ? "Removed." : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your study time.");
    } finally {
      setSaving(false);
    }
  }

  function reminder(): Reminder {
    return { cue, time, days };
  }

  const ready = time !== "" && days.length > 0;

  function googleUrl() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return googleCalendarUrl(reminder(), new Date(), window.location.origin, zone);
  }

  // announce what is missing and put focus where it is fixed
  function explain() {
    if (days.length === 0) {
      setProblem(NO_DAY);
      daysRef.current?.focus();
    } else {
      setProblem(NO_TIME);
      timeRef.current?.focus();
    }
  }

  // worked out again at the click, so a page left open never gives a first date in the past
  function openGoogle(e: MouseEvent<HTMLAnchorElement>) {
    if (ready) {
      e.currentTarget.href = googleUrl();
    } else {
      e.preventDefault();
      explain();
    }
  }

  function download() {
    if (!ready) return explain();
    const file = icsFile(reminder(), new Date(), window.location.origin);
    const url = URL.createObjectURL(new Blob([file], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "streakly-study-time.ics";
    link.click();
    // later: Safari may not have read it yet
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function toggleDay(day: number) {
    setProblem("");
    setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);
  }

  return (
    <section id="study-time" aria-labelledby="study-time-h" className={`mt-7 scroll-mt-4 ${FADE_IN}`}>
      <h2 id="study-time-h" ref={headingRef} tabIndex={-1} className={`${HEADING} text-[18px]`}>
        Study time
      </h2>
      <div className={`mt-3 ${SHEET}`}>
        <form noValidate onSubmit={handleSave} className="p-4">
          <label htmlFor="study-time-cue" className="text-sm font-bold">
            When and where will you study?
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="study-time-cue"
              maxLength={MAX_LENGTH}
              value={text}
              onChange={(e) => {
                setDraft(e.target.value);
                setStatus("");
              }}
              aria-describedby={`study-time-example${error ? " study-time-error" : ""}`}
              className={INPUT}
            />
            <button type="submit" aria-disabled={saving} className={BTN_PRIMARY}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
          <p id="study-time-example" className="mt-1.5 text-[13px] font-medium text-ink-3">
            Like: After dinner, at my desk
          </p>
          {error && (
            <p id="study-time-error" role="alert" className={`mt-3 ${ALERT}`}>
              {error}
            </p>
          )}
          {/* always rendered so screen readers hear the message when it appears */}
          <p role="status" className="text-[13px] font-semibold text-ink-2">
            {status && (
              <span className="mt-2 flex items-center gap-1.5">
                <CheckCircleIcon aria-hidden className="size-4 text-sage" />
                {status}
              </span>
            )}
          </p>
        </form>

        <div className="border-t border-line p-4">
          <h3 className="font-bold">Calendar reminder</h3>
          <label htmlFor="study-time-at" className="mt-3 block text-sm font-bold">
            Time
          </label>
          <input
            id="study-time-at"
            ref={timeRef}
            type="time"
            value={time}
            aria-invalid={problem === NO_TIME ? true : undefined}
            aria-describedby={problem === NO_TIME ? "reminder-problem" : undefined}
            onChange={(e) => {
              setTime(e.target.value);
              setProblem("");
            }}
            className={`mt-1.5 max-w-44 ${INPUT}`}
          />

          <p id="study-time-days" className="mt-3 text-sm font-bold">
            Days
          </p>
          {/* seven 44px buttons don't fit a small phone, so they wrap to 4 + 3 until there is room */}
          <div
            ref={daysRef}
            role="group"
            aria-labelledby="study-time-days"
            aria-describedby={problem === NO_DAY ? "reminder-problem" : undefined}
            tabIndex={-1}
            className="@container mt-1.5"
          >
            <div className="grid grid-cols-4 gap-1.5 @min-[22rem]:grid-cols-7">
              {DAYS.map((name, day) => {
                const on = days.includes(day);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={on}
                    onClick={() => toggleDay(day)}
                    // the tick as well as the tint marks a chosen day
                    className={`flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-[1.5px] text-[13px] font-bold transition ${on ? "border-ember-ink bg-ember-wash text-ember-ink" : "border-ink-3 bg-sheet text-ink-2"}`}
                  >
                    <CheckIcon aria-hidden weight="bold" className={`size-3.5 ${on ? "" : "invisible"}`} />
                    {name.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
          {problem && (
            <p id="reminder-problem" role="alert" className={`mt-3 ${ALERT}`}>
              {problem}
            </p>
          )}

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <a
              href={ready ? googleUrl() : "#study-time"}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openGoogle}
              // middle click and "open in new tab" skip onClick
              onAuxClick={openGoogle}
              onContextMenu={(e) => {
                if (ready) e.currentTarget.href = googleUrl();
              }}
              className={`${BTN_QUIET} py-2`}
            >
              <CalendarPlusIcon aria-hidden className="size-5 shrink-0" />
              Add to Google Calendar
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <button type="button" onClick={download} className={`${BTN_QUIET} py-2`}>
              <DownloadSimpleIcon aria-hidden className="size-5 shrink-0" />
              Download for other calendars
            </button>
          </div>
          <p className="mt-3 text-[13px] font-medium text-ink-3">
            Your calendar app sends the reminder. If you change it later, delete the old one there first. StreakLy
            doesn't save the time or days.
          </p>
        </div>
      </div>
    </section>
  );
}
