import React, { useRef, useState } from "react";
import { Link } from "react-router";
import { PlayIcon } from "@phosphor-icons/react";
import type { Json, SubjectsResponse } from "../../../../server/src/contract/api";
import EstimateFields from "../topics/EstimateFields";
import { ALERT, BTN_PRIMARY, BTN_QUIET, HEADING, INPUT, SHEET } from "../ui/classes";

export type Subject = Json<SubjectsResponse>["subjects"][number];

type Props = {
  subjects: Subject[]; // active ones
  onAddSubject: (name: string) => Promise<Subject>;
  onStart: (subject: Subject, topicName: string, estimatedHours: number) => Promise<void>;
};

const NEW_SUBJECT = "";

/** With no topics yet: one subject, one topic and a time estimate, then the timer starts. */
export default function QuickStart({ subjects, onAddSubject, onStart }: Props) {
  const [chosenId, setChosenId] = useState<string | null>(null); // null until they choose
  const [subjectName, setSubjectName] = useState("");
  const [topicName, setTopicName] = useState("");
  const [hours, setHours] = useState("1");
  const [minutes, setMinutes] = useState("0");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitRef = useRef<HTMLButtonElement>(null);

  const subjectId = chosenId ?? subjects[0]?.id ?? NEW_SUBJECT;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    // the API stores decimal hours with 2 decimals; the fields' own limits keep it under the maximum
    const estimatedHours = Math.round((Number(hours) + Number(minutes) / 60) * 100) / 100;
    if (estimatedHours <= 0) {
      setError("Estimated time must be more than 0m.");
      document.getElementById("quick-hours")?.focus();
      return;
    }
    setSaving(true);
    try {
      let subject = subjects.find((s) => s.id === subjectId);
      if (!subject) {
        subject = await onAddSubject(subjectName);
        submitRef.current?.focus(); // the name field goes away, maybe with focus in it
        // chosen now, so a retry after a failed topic doesn't create the subject again
        setChosenId(subject.id);
      }
      await onStart(subject, topicName, estimatedHours);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add the topic");
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="quick-heading" className={`p-4 ${SHEET}`}>
      <h2 id="quick-heading" className={`${HEADING} text-[18px] leading-tight`}>
        What are you studying?
      </h2>
      <p className="mt-1 text-[15px] text-ink-2">Name one topic and start. You can add the rest later.</p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        {subjects.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="quick-subject" className="text-sm font-bold">
              Subject
            </label>
            <select
              id="quick-subject"
              value={subjectId}
              onChange={(e) => setChosenId(e.target.value)}
              className={`${INPUT} cursor-pointer`}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value={NEW_SUBJECT}>New subject</option>
            </select>
          </div>
        )}
        {subjectId === NEW_SUBJECT && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="quick-subject-name" className="text-sm font-bold">
              {subjects.length > 0 ? "New subject name" : "Subject"}
            </label>
            <input
              type="text"
              id="quick-subject-name"
              value={subjectName}
              onChange={(e) => {
                setSubjectName(e.target.value);
                setChosenId(NEW_SUBJECT); // a list that loads late must not switch them to another subject
              }}
              required
              className={INPUT}
            />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="quick-topic" className="text-sm font-bold">
            Topic
          </label>
          <input
            type="text"
            id="quick-topic"
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            required
            className={INPUT}
          />
        </div>
        <EstimateFields
          idPrefix="quick"
          hours={hours}
          minutes={minutes}
          onHoursChange={setHours}
          onMinutesChange={setMinutes}
        />
        {error && (
          <p role="alert" className={ALERT}>
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <button
            ref={submitRef}
            type="submit"
            aria-disabled={saving}
            className={`${BTN_PRIMARY} aria-disabled:opacity-60`}
          >
            <PlayIcon aria-hidden className="size-5 shrink-0" />
            {saving ? "Starting…" : "Start studying"}
          </button>
          {subjects.length === 0 && (
            <Link to="/subjects/import" className={BTN_QUIET}>
              Import from Form 5
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}
