import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { CameraIcon, DownloadSimpleIcon, ImageBrokenIcon, TrashIcon } from "@phosphor-icons/react";
import { apiFetch, cachedGet } from "../../lib/api";
import { formatDuration } from "../../lib/dates";
import { lastCount, saveCount } from "../../lib/listCount";
import { ALERT, BTN_QUIET, FADE_IN, HEADING, ICON_BTN, INPUT, SHEET, STALE } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../ui/Skeleton";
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
  "min-h-11 min-w-0 cursor-pointer rounded-2xl bg-danger px-3.5 text-sm font-bold text-sheet transition-[transform,background-color,border-color,color] duration-160 ease-out hover:bg-danger/90 active:scale-97";

// the history and its export share one filtered list, so both live here
function sessionsPath(subjectId: string, from: string, to: string) {
  // send only the filters that are set; the server reads a missing one as "any"
  const params = new URLSearchParams();
  if (subjectId) params.set("subjectId", subjectId);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return `/sessions?${params}`;
}

/**
 * History tab: past sessions with filters, share and delete, proof photos and CSV export.
 * `onDelete` lets the other tabs reload their totals.
 */
export default function SessionHistory({ onDelete }: { onDelete: () => void }) {
  const cached = cachedGet<{ sessions: Session[] }>(sessionsPath("", "", ""));
  const [subjects, setSubjects] = useState<Subject[]>(
    () => cachedGet<{ subjects: Subject[] }>("/subjects")?.subjects ?? [],
  );
  const [subjectId, setSubjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sessions, setSessions] = useState<Session[]>(cached?.sessions ?? []);
  // the filters the shown list was loaded with; differs from the current ones while a new list loads
  const [shownPath, setShownPath] = useState(sessionsPath("", "", ""));
  const [loading, setLoading] = useState(!cached);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState(""); // a failed share/delete; the list stays
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to re-run the loads
  const [confirmingId, setConfirmingId] = useState<string | null>(null); // session waiting for "Delete?" confirm
  const [status, setStatus] = useState("");
  const [removingPhotoId, setRemovingPhotoId] = useState<string | null>(null); // waiting for "Remove photo?" confirm
  const [photoError, setPhotoError] = useState<{ id: string; message: string } | null>(null);
  // an unfiltered load found at least one session: only then are filters and Export worth showing
  const [hasSessions, setHasSessions] = useState((cached?.sessions.length ?? 0) > 0);
  const [sharing, setSharing] = useState<Set<string>>(new Set()); // share flips waiting on the server
  const inFlight = useRef(new Set<string>()); // "delete:id" / "photo:id" requests already sent
  const headingRef = useRef<HTMLHeadingElement>(null);
  const writes = useRef(0); // bumped when a share/delete/photo change starts and ends: a reply read meanwhile may predate it

  const filtered = subjectId !== "" || from !== "" || to !== "";
  const path = sessionsPath(subjectId, from, to);
  const refreshing = !loading && shownPath !== path;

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
    let ignore = false; // a reply for filters the user already changed
    async function load() {
      const writesAtStart = writes.current;
      try {
        const data = await apiFetch(path);
        if (ignore) return;
        if (writes.current !== writesAtStart) {
          setAttempt((a) => a + 1); // a change landed meanwhile: this reply would undo it, so read again
          return;
        }
        setSessions(data.sessions);
        setShownPath(path);
        if (path === sessionsPath("", "", "")) {
          setHasSessions(data.sessions.length > 0);
          saveCount("history", data.sessions.length);
        }
        setLoadError("");
      } catch (error) {
        if (ignore) return;
        setLoadError(
          error instanceof Error ? error.message : "Could not load sessions",
        );
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [path, attempt]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(attempt + 1);
  }

  function setShared(id: string, isShared: boolean) {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, is_shared: isShared } : s)));
  }

  async function toggleShared(session: Session) {
    if (sharing.has(session.id)) return;
    setActionError("");
    // flip at once; the switch is aria-disabled until the server answers
    setShared(session.id, !session.is_shared);
    setSharing((prev) => new Set(prev).add(session.id));
    writes.current++;
    try {
      await apiFetch(`/sessions/${session.id}/shared`, {
        method: "PATCH",
        body: JSON.stringify({ is_shared: !session.is_shared }),
      });
    } catch (error) {
      setShared(session.id, session.is_shared);
      setActionError(
        error instanceof Error ? error.message : "Could not update the session",
      );
    } finally {
      writes.current++;
      setSharing((prev) => {
        const next = new Set(prev);
        next.delete(session.id);
        return next;
      });
    }
  }

  async function handleDelete(session: Session) {
    const key = `delete:${session.id}`;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    writes.current++;
    setActionError("");
    // take the row out now; on failure it goes back where it was
    const index = sessions.findIndex((s) => s.id === session.id);
    const remaining = sessions.filter((s) => s.id !== session.id);
    const emptied = !filtered && remaining.length === 0;
    setSessions(remaining);
    // deleting the very last session takes the filters away again
    if (emptied) setHasSessions(false);
    setConfirmingId(null);
    setStatus(`Deleted the ${session.topic_name} session.`);
    // the row (and the focused button) is gone, so park focus on the list heading
    headingRef.current?.focus();
    try {
      await apiFetch(`/sessions/${session.id}`, { method: "DELETE" });
      if (!filtered) saveCount("history", remaining.length);
      onDelete();
    } catch (error) {
      setSessions((prev) => {
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, session);
        return next;
      });
      if (emptied) setHasSessions(true);
      setStatus("");
      setActionError(
        error instanceof Error ? error.message : "Could not delete the session",
      );
    } finally {
      writes.current++;
      inFlight.current.delete(key);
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
    const key = `photo:${session.id}`;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    writes.current++;
    setPhotoError(null);
    // the Remove button goes away, so hand focus to the row's "Add photo" button
    flushSync(() => {
      setProofUrl(session.id, null);
      setRemovingPhotoId(null);
    });
    setStatus(`Removed the photo from the ${session.topic_name} session.`);
    document.getElementById(`photo-${session.id}`)?.focus();
    try {
      await apiFetch(`/sessions/${session.id}/proof`, { method: "DELETE" });
    } catch (error) {
      // put the photo back unless a new one was uploaded meanwhile
      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id && s.proof_url === null ? { ...s, proof_url: session.proof_url } : s,
        ),
      );
      setStatus("");
      setPhotoError({
        id: session.id,
        message: error instanceof Error ? error.message : "Could not remove the photo",
      });
    } finally {
      writes.current++;
      inFlight.current.delete(key);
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
        <div className={`${FILTER_BAR} ${FADE_IN}`}>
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
          <div className={DATE_PAIR}>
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
          <div className={FILTER_BUTTONS}>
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
        <HistorySkeleton filters={!hasSessions && lastCount("history", 6) > 0} />
      ) : (
        // the old list stays up, dimmed, while new filters load
        <div aria-busy={refreshing || undefined} className={`${FADE_IN} ${refreshing ? STALE : ""}`}>
          {sessions.length === 0 ? (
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
                          aria-disabled={sharing.has(s.id) || undefined}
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
                            writes.current++;
                            // a new photo makes the open "Remove photo?" confirm stale
                            setRemovingPhotoId((cur) => (cur === s.id ? null : cur));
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
        </div>
      )}
    </section>
  );
}

// the filter bar's layout, shared with its skeleton so both sit the same at every width
const FILTER_BAR =
  "mt-3 flex flex-col gap-2.5 desk:grid desk:grid-cols-[minmax(9rem,14rem)_minmax(10rem,11rem)_minmax(10rem,11rem)_auto] desk:items-end desk:gap-x-4";
const DATE_PAIR = "grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 desk:contents";
const FILTER_BUTTONS = "flex flex-wrap gap-2 desk:justify-end desk:justify-self-end";

function FieldSkeleton() {
  return (
    <div className="min-w-0">
      <SkeletonLine className={`${LABEL} w-14`} />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}

function HistorySkeleton({ filters }: { filters: boolean }) {
  return (
    <SkeletonRegion>
      {filters && (
        <div className={FILTER_BAR}>
          <FieldSkeleton />
          <div className={DATE_PAIR}>
            <FieldSkeleton />
            <FieldSkeleton />
          </div>
          <div className={FILTER_BUTTONS}>
            <Skeleton className="h-11 w-[8.5rem] rounded-2xl" />
          </div>
        </div>
      )}
      <div className={`mt-3 divide-y divide-line ${SHEET}`}>
        {Array.from({ length: lastCount("history", 6) }, (_, i) => (
          <div key={i} className="py-2 pr-2 pl-4 desk:flex desk:flex-wrap desk:items-center desk:gap-x-4">
            <div className="flex items-start gap-3 desk:min-w-0 desk:flex-1">
              <div className="min-w-0 flex-1 pt-1.5">
                <SkeletonLine className="w-40 max-w-full text-[15.5px]" />
                <SkeletonLine className="w-56 max-w-full text-[13px]" />
              </div>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 desk:mt-0">
              <span className="flex min-h-11 items-center gap-2.5 text-[13px]">
                <Skeleton className="h-6 w-10 rounded-lg" />
                <SkeletonLine className="w-12" />
              </span>
              <span className="ml-auto flex items-center gap-1">
                <span className="grid size-11 place-items-center">
                  <Skeleton className="size-5 rounded-md" />
                </span>
                <span className="grid size-11 place-items-center">
                  <Skeleton className="size-5 rounded-md" />
                </span>
              </span>
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
