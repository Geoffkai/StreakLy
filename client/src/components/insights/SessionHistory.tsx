import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { CameraIcon, DownloadSimpleIcon, ImageBrokenIcon, TrashIcon } from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import { formatDuration } from "../../lib/dates";
import { ALERT, BTN_QUIET, HEADING, ICON_BTN, INPUT, SHEET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { subjectDot } from "../ui/subjectColor";
import ProofButton from "../proof/ProofButton";
import LoadError from "./LoadError";
import { fromLocalDate, shortDate } from "./weekDates";
import { downloadSessionsCsv } from "./exportCsv";

type Subject = { id: string; name: string; is_archived: boolean };

type Session = {
  id: string;
  topic_id: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  local_date: string;
  is_shared: boolean;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  proof_url: string | null;
};

const LABEL = "mb-1 block text-[13px] font-bold text-ink-2";

// a destructive confirm: danger red (Brand "Discard, errors"), white text 6.6:1
const BTN_DANGER =
  "min-h-11 min-w-0 cursor-pointer rounded-2xl bg-danger px-3.5 text-sm font-bold text-sheet transition hover:bg-danger/90 active:scale-98";

// the history and its export share one filtered list, so both live here
export default function SessionHistory({ onDelete }: { onDelete: () => void }) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState(""); // a failed share/delete; the list stays
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the loads
  const [confirmingId, setConfirmingId] = useState<string | null>(null); // session waiting for "Delete?" confirm
  const [status, setStatus] = useState("");
  const [removingPhotoId, setRemovingPhotoId] = useState<string | null>(null); // waiting for "Remove photo?" confirm
  const [photoError, setPhotoError] = useState<{ id: string; message: string } | null>(null);
  // an unfiltered load found at least one session: only then are filters and Export worth showing
  const [hasSessions, setHasSessions] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const filtered = subjectId !== "" || from !== "" || to !== "";

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch("/subjects");
        setSubjects(data.subjects);
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load subjects",
        );
      }
    }
    load();
  }, [attempt]);

  useEffect(() => {
    async function load() {
      try {
        // send only the filters that are set; the server reads a missing one as "any"
        const params = new URLSearchParams();
        if (subjectId) params.set("subjectId", subjectId);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const data = await apiFetch(`/sessions?${params}`);
        setSessions(data.sessions);
        if (!subjectId && !from && !to) setHasSessions(data.sessions.length > 0);
        setLoadError("");
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load sessions",
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [subjectId, from, to, attempt]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(attempt + 1);
  }

  async function toggleShared(session: Session) {
    setActionError("");
    try {
      const data = await apiFetch(`/sessions/${session.id}/shared`, {
        method: "PATCH",
        body: JSON.stringify({ is_shared: !session.is_shared }),
      });
      // the PATCH reply has no names, so keep this row and copy over just the flag
      setSessions(
        sessions.map((s) =>
          s.id === session.id ? { ...s, is_shared: data.session.is_shared } : s,
        ),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not update the session",
      );
    }
  }

  async function handleDelete(session: Session) {
    setActionError("");
    try {
      await apiFetch(`/sessions/${session.id}`, { method: "DELETE" });
      const remaining = sessions.filter((s) => s.id !== session.id);
      setSessions(remaining);
      // deleting the very last session takes the filters away again
      if (!filtered && remaining.length === 0) setHasSessions(false);
      setConfirmingId(null);
      setStatus(`Deleted the ${session.topic_name} session.`);
      // the row (and the focused button) is gone, so park focus on the list heading
      headingRef.current?.focus();
      onDelete();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete the session",
      );
    }
  }

  function keep(id: string) {
    // render the trash button again first, then give it focus back
    flushSync(() => setConfirmingId(null));
    document.getElementById(`delete-${id}`)?.focus();
  }

  function setProofUrl(id: string, proofUrl: string | null) {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, proof_url: proofUrl } : s)));
  }

  async function removePhoto(session: Session) {
    setPhotoError(null);
    try {
      await apiFetch(`/sessions/${session.id}/proof`, { method: "DELETE" });
      // the Remove button goes away, so hand focus to the row's "Add photo" button
      flushSync(() => {
        setProofUrl(session.id, null);
        setRemovingPhotoId(null);
      });
      setStatus(`Removed the photo from the ${session.topic_name} session.`);
      document.getElementById(`photo-${session.id}`)?.focus();
    } catch (error) {
      setPhotoError({
        id: session.id,
        message: error instanceof Error ? error.message : "Could not remove the photo",
      });
    }
  }

  function keepPhoto(id: string) {
    flushSync(() => setRemovingPhotoId(null));
    document.getElementById(`remove-photo-${id}`)?.focus();
  }

  function clearFilters() {
    setSubjectId("");
    setFrom("");
    setTo("");
  }

  return (
    <section aria-labelledby="history-h">
      <h2
        id="history-h"
        ref={headingRef}
        tabIndex={-1}
        className={`${HEADING} text-[18px] outline-none desk:text-xl`}
      >
        Session history
      </h2>

      {/* filters and Export only once there is something to filter, so "No sessions yet" stands alone */}
      {hasSessions && (
        // desk: one row of Subject, From, To and the buttons; the 10rem floor keeps "mm/dd/yyyy" clear of the calendar icon at 1024px
        <div className="mt-3 flex flex-col gap-2.5 desk:grid desk:grid-cols-[minmax(9rem,14rem)_minmax(10rem,11rem)_minmax(10rem,11rem)_auto] desk:items-end desk:gap-x-4">
          <div>
            <label htmlFor="history-subject" className={LABEL}>
              Subject
            </label>
            <select
              id="history-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className={`${INPUT} cursor-pointer`}
            >
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.is_archived ? `${s.name} (archived)` : s.name}
                </option>
              ))}
            </select>
          </div>
          {/* stacked under 380px: side by side, "mm/dd/yyyy" hides behind the calendar icon */}
          {/* desk: contents, so From and To become their own toolbar cells; each keeps its own label */}
          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 desk:contents">
            <div className="min-w-0">
              <label htmlFor="history-from" className={LABEL}>
                From
              </label>
              <input
                type="date"
                id="history-from"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                className={INPUT}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="history-to" className={LABEL}>
                To
              </label>
              <input
                type="date"
                id="history-to"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                className={INPUT}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 desk:justify-end desk:justify-self-end">
            {filtered && (
              <button
                type="button"
                onClick={clearFilters}
                className={`${BTN_QUIET} text-sm`}
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadSessionsCsv(sessions)}
              disabled={loadError !== "" || sessions.length === 0}
              className={`${BTN_QUIET} text-sm desk:whitespace-nowrap`}
            >
              <DownloadSimpleIcon aria-hidden className="size-5" />
              Export CSV
            </button>
          </div>
        </div>
      )}

      <p role="status" className="sr-only">
        {status}
      </p>

      {actionError && (
        <p role="alert" className={`mt-3 ${ALERT}`}>
          {actionError}
        </p>
      )}

      {loadError ? (
        <LoadError message={loadError} onRetry={retry} />
      ) : loading ? (
        <p className="mt-3 text-sm text-ink-3">Loading…</p>
      ) : sessions.length === 0 ? (
        <div className="mt-3">
          {filtered ? (
            <EmptyState
              title="No sessions match"
              action={
                <button
                  type="button"
                  onClick={clearFilters}
                  className={BTN_QUIET}
                >
                  Clear filters
                </button>
              }
            >
              Try another subject or date range.
            </EmptyState>
          ) : (
            <EmptyState
              title="No sessions yet"
              action={
                <Link to="/today" className={BTN_QUIET}>
                  Go to Today
                </Link>
              }
            >
              Sessions you log on Today show up here.
            </EmptyState>
          )}
        </div>
      ) : (
        <ul className={`mt-3 divide-y divide-line ${SHEET}`}>
          {sessions.map((s) => {
            const day = shortDate(fromLocalDate(s.local_date));
            const name = `${s.topic_name} session from ${day}`;
            return (
              <li key={s.id} className="py-2 pr-2 pl-4 desk:flex desk:flex-wrap desk:items-center desk:gap-x-4">
                <div className="flex items-start gap-3 desk:min-w-0 desk:flex-1">
                  <div className="min-w-0 flex-1 pt-1.5">
                    <p className="text-[15.5px] font-bold break-words">
                      {s.topic_name}
                    </p>
                    <p className="flex items-start gap-1.5 text-[13px] font-[550] text-ink-3">
                      <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${subjectDot(s.subject_id)}`} />
                      <span className="min-w-0 break-words">
                        {s.subject_name} · {day} ·{" "}
                        {formatDuration(s.duration_seconds)}
                      </span>
                    </p>
                  </div>
                  {s.proof_url && (
                    // signed links expire after an hour: hide a stale one instead of a broken icon (key remounts it for a new link)
                    <img
                      key={s.proof_url}
                      src={s.proof_url}
                      alt={`Proof photo for ${s.topic_name}`}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.hidden = true;
                      }}
                      className="mt-1.5 size-10 shrink-0 rounded-lg border border-line object-cover"
                    />
                  )}
                </div>
                {/* one controls row: share on the left, photo and delete as icon buttons on the right; wraps instead of overflowing while "Uploading photo…" shows */}
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 desk:mt-0">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-ink-2">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={s.is_shared}
                      onChange={() => toggleShared(s)}
                      className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-lg border-[1.5px] border-ink-3 bg-sheet transition before:absolute before:top-[2.5px] before:left-[2.5px] before:size-4 before:rounded-[25%] before:bg-ink-3 before:transition before:content-[''] checked:border-ink checked:bg-ink checked:before:translate-x-4 checked:before:bg-sheet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-deep"
                    />
                    Shared
                    <span className="sr-only">: {name}</span>
                  </label>
                  <div className="ml-auto flex items-center gap-1">
                    <ProofButton
                      sessionId={s.id}
                      id={`photo-${s.id}`}
                      label={`${s.proof_url ? "Replace photo" : "Add photo"}: ${name}`}
                      onUploaded={(url) => {
                        setProofUrl(s.id, url);
                        // a new photo makes the open "Remove photo?" confirm stale
                        if (removingPhotoId === s.id) setRemovingPhotoId(null);
                      }}
                      onError={(message) => setPhotoError(message ? { id: s.id, message } : null)}
                      // while uploading the button says "Uploading photo…", so it widens to fit the words
                      className={`${ICON_BTN} aria-disabled:w-auto aria-disabled:px-3 aria-disabled:text-[13px] aria-disabled:font-semibold`}
                    >
                      <CameraIcon aria-hidden className="size-5" />
                    </ProofButton>
                    {/* a broken-image icon, not a second trash can, so it can't be mistaken for deleting the session */}
                    {s.proof_url && removingPhotoId !== s.id && (
                      <button
                        type="button"
                        id={`remove-photo-${s.id}`}
                        aria-label={`Remove photo: ${name}`}
                        onClick={() => setRemovingPhotoId(s.id)}
                        className={ICON_BTN}
                      >
                        <ImageBrokenIcon aria-hidden className="size-5" />
                      </button>
                    )}
                    {/* while confirming, the trash makes way and the confirm gets its own row below */}
                    {confirmingId !== s.id && (
                      <button
                        type="button"
                        id={`delete-${s.id}`}
                        aria-label={`Delete ${name}`}
                        onClick={() => setConfirmingId(s.id)}
                        className={ICON_BTN}
                      >
                        <TrashIcon aria-hidden className="size-5" />
                      </button>
                    )}
                  </div>
                </div>
                {/* desk: own line, buttons kept to their words and set under the controls they replace */}
                {s.proof_url && removingPhotoId === s.id && (
                  <div className="mt-1 mr-2 mb-1 grid grid-cols-2 gap-2 desk:basis-full desk:grid-cols-[repeat(2,minmax(7rem,max-content))] desk:justify-end">
                    <button
                      type="button"
                      autoFocus
                      aria-label={`Remove photo: ${name}`}
                      onClick={() => removePhoto(s)}
                      className={BTN_DANGER}
                    >
                      Remove photo
                    </button>
                    <button
                      type="button"
                      onClick={() => keepPhoto(s.id)}
                      className={`${BTN_QUIET} px-3.5 text-sm`}
                    >
                      Keep
                    </button>
                  </div>
                )}
                {confirmingId === s.id && (
                  <div className="mt-1 mr-2 mb-1 grid grid-cols-2 gap-2 desk:basis-full desk:grid-cols-[repeat(2,minmax(7rem,max-content))] desk:justify-end">
                    <button
                      type="button"
                      autoFocus
                      aria-label={`Delete ${name}`}
                      onClick={() => handleDelete(s)}
                      className={BTN_DANGER}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => keep(s.id)}
                      className={`${BTN_QUIET} px-3.5 text-sm`}
                    >
                      Keep
                    </button>
                  </div>
                )}
                {photoError?.id === s.id && (
                  <p role="alert" className={`mr-2 mb-1.5 ${ALERT} desk:basis-full`}>
                    {photoError.message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
