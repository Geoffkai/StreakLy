import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { CameraIcon, DownloadSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { apiFetch } from "../../lib/api";
import { formatDuration } from "../../lib/dates";
import { ALERT, BTN_QUIET, HEADING, ICON_BTN, INPUT } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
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
  const headingRef = useRef<HTMLHeadingElement>(null);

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
      setSessions(sessions.filter((s) => s.id !== session.id));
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

  const filtered = subjectId !== "" || from !== "" || to !== "";

  return (
    <section aria-labelledby="history-h">
      <h2
        id="history-h"
        ref={headingRef}
        tabIndex={-1}
        className={`${HEADING} text-[17px] outline-none`}
      >
        Session history
      </h2>

      {/* Filters */}
      <div className="mt-3 flex flex-col gap-2.5">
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
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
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
          <div className="min-w-0 flex-1">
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
        <div className="flex flex-wrap gap-2">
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
            className={`${BTN_QUIET} text-sm`}
          >
            <DownloadSimpleIcon aria-hidden className="size-5" />
            Export CSV
          </button>
        </div>
      </div>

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
        <ul className="mt-3 divide-y divide-line rounded-[20px] border border-line bg-sheet">
          {sessions.map((s) => {
            const day = shortDate(fromLocalDate(s.local_date));
            const name = `${s.topic_name} session from ${day}`;
            return (
              <li key={s.id} className="py-2 pr-2 pl-3.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1 pt-1.5">
                    <p className="text-[15.5px] font-bold break-words">
                      {s.topic_name}
                    </p>
                    <p className="text-[13px] font-[550] break-words text-ink-3">
                      {s.subject_name} · {day} ·{" "}
                      {formatDuration(s.duration_seconds)}
                    </p>
                  </div>
                  {confirmingId === s.id ? (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        autoFocus
                        aria-label={`Delete ${name}`}
                        onClick={() => handleDelete(s)}
                        className="min-h-11 cursor-pointer rounded-xl bg-ember-deep px-3.5 text-sm font-bold text-sheet transition hover:bg-ember-ink active:scale-98"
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
                  ) : (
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
                <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-ink-2">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s.is_shared}
                    onChange={() => toggleShared(s)}
                    className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-lg border-[1.5px] border-ink-3 bg-sheet transition before:absolute before:top-[2.5px] before:left-[2.5px] before:size-4 before:rounded-[25%] before:bg-ink-3 before:transition before:content-[''] checked:border-ink checked:bg-ink checked:before:translate-x-4 checked:before:bg-sheet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-deep"
                  />
                  Shared to feed
                  <span className="sr-only">: {name}</span>
                </label>
                <div className="flex flex-wrap items-center gap-2 pb-1">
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
                      className="size-14 shrink-0 rounded-xl border border-line object-cover"
                    />
                  )}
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
                    className={`${BTN_QUIET} px-3.5 text-sm`}
                  >
                    <CameraIcon aria-hidden className="size-5" />
                    {s.proof_url ? "Replace photo" : "Add photo"}
                  </ProofButton>
                  {s.proof_url &&
                    (removingPhotoId === s.id ? (
                      <>
                        <button
                          type="button"
                          autoFocus
                          aria-label={`Remove photo: ${name}`}
                          onClick={() => removePhoto(s)}
                          className="min-h-11 cursor-pointer rounded-xl bg-ember-deep px-3.5 text-sm font-bold text-sheet transition hover:bg-ember-ink active:scale-98"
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
                      </>
                    ) : (
                      <button
                        type="button"
                        id={`remove-photo-${s.id}`}
                        aria-label={`Remove photo: ${name}`}
                        onClick={() => setRemovingPhotoId(s.id)}
                        className={`${BTN_QUIET} px-3.5 text-sm`}
                      >
                        <TrashIcon aria-hidden className="size-5" />
                        Remove
                      </button>
                    ))}
                </div>
                {photoError?.id === s.id && (
                  <p role="alert" className={`mb-1.5 ${ALERT}`}>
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
