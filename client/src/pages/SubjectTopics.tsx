import React, { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { apiFetch, cachedGet } from "../lib/api";
import type {
  Json,
  SubjectResponse,
  SubjectsResponse,
  TopicProgressResponse,
  TopicResponse,
  TopicsResponse,
} from "../../../server/src/contract/api";
import { formatDuration } from "../lib/dates";
import { lastCount, saveCount } from "../lib/listCount";
import { toStudyUrl } from "../lib/studyUrl";
import {
  PlusIcon,
  PencilSimpleIcon,
  ArchiveIcon,
  CaretDownIcon,
  CaretLeftIcon,
} from "@phosphor-icons/react";
import EstimateFields from "../components/topics/EstimateFields";
import NotesLink from "../components/topics/NotesLink";
import ExamDate from "../components/topics/ExamDate";
import {
  ProgressBar,
  BarLegend,
  StatusTag,
} from "../components/topics/TopicProgress";
import EmptyState from "../components/ui/EmptyState";
import {
  ALERT,
  BTN_PRIMARY,
  BTN_QUIET,
  FADE_IN,
  HEADING,
  ICON_BTN,
  INPUT,
  PAGE_TITLE,
  SHEET,
} from "../components/ui/classes";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../components/ui/Skeleton";
import { subjectDot } from "../components/ui/subjectColor";

type Subject = Json<SubjectsResponse>["subjects"][number];
type Topic = Json<TopicsResponse>["topics"][number];
type TopicProgress = Json<TopicProgressResponse>["topics"][number];

// the API stores decimal hours: 1h 30m -> 1.5 (numeric(5,2), so 2 decimals)
function toHours(hours: string, minutes: string) {
  return Math.round((Number(hours) + Number(minutes) / 60) * 100) / 100;
}

// "" when the estimate is fine, otherwise the message to show
function hoursProblem(value: number) {
  if (value <= 0) return "Estimated time must be more than 0m.";
  if (value > 999.99) return "Estimated time can be 999h 59m at most.";
  return "";
}

const LINK_PROBLEM = "Enter a full web link, like https://example.com/notes.";

type LinkFieldProps = {
  id: string;
  value: string;
  errorId?: string; // the form's error, when it is about the link
  onChange: (value: string) => void;
};

function LinkField({ id, value, errorId, onChange }: LinkFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-bold">
        Web link (optional)
      </label>
      {/* not type="url": the browser would refuse "drive.google.com/x", which we accept */}
      <input
        type="text"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId ? `${errorId} ${id}-hint` : `${id}-hint`}
        className={`mt-1.5 ${INPUT}`}
      />
      <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-3">
        An online PDF, course page or playlist. It appears as “Open notes”. Files saved only on your device can't be
        linked.
      </p>
    </div>
  );
}

const reason = (result: PromiseRejectedResult) =>
  result.reason instanceof Error ? result.reason.message : "Try again.";

// what the last visit left: the subject list (AppLayout always fetches it; after a change emptied the cache,
// the rail's own list), this subject's topics and everyone's progress
function readCache(id: string | undefined, known: Subject[]) {
  const all = cachedGet<Json<SubjectsResponse>>("/subjects")?.subjects;
  const subject = (all ?? known).find((s) => s.id === id) ?? null;
  const topics = cachedGet<Json<TopicsResponse>>(`/topics?subjectId=${id}`)?.topics;
  const progress = cachedGet<Json<TopicProgressResponse>>("/progress/topics")?.topics;
  return {
    subject,
    subjects: all ? all.filter((s) => !s.is_archived) : known,
    topics,
    progress,
    ready: Boolean(subject && topics && progress),
  };
}

// one mount for every subject: the desk rail stays put while its links switch the page in place
export default function SubjectTopics() {
  const { id } = useParams();
  const [initial] = useState(() => readCache(id, []));
  const [shownId, setShownId] = useState(id);
  const [subject, setSubject] = useState<Subject | null>(initial.subject);
  const [subjects, setSubjects] = useState<Subject[]>(initial.subjects); // active subjects, for the desk rail
  const [topics, setTopics] = useState<Topic[]>(initial.topics ?? []);
  const [progress, setProgress] = useState<TopicProgress[]>(initial.progress ?? []);
  // the topics part; the header and rail draw as soon as `subject` is known
  const [loading, setLoading] = useState(!initial.ready);
  // content that replaces a skeleton fades in; a cached visit just appears
  const [topicsFade, setTopicsFade] = useState(!initial.ready);
  const [headerFade] = useState(!initial.subject);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const [error, setError] = useState(""); // archive / unarchive failures

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [link, setLink] = useState("");
  const [addError, setAddError] = useState("");
  const [saving, setSaving] = useState(false); // an add on its way: Save reads "Adding…"
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editMinutes, setEditMinutes] = useState("");
  const [editLink, setEditLink] = useState("");
  const [editError, setEditError] = useState("");

  const [focusId, setFocusId] = useState<string | null>(null); // row whose edit button takes focus when it (re)appears
  const [lastArchived, setLastArchived] = useState<Topic | null>(null); // for "Archived X. Undo"
  const [editing, setEditing] = useState(false); // edit + archive buttons show only while editing
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set()); // topics with an edit or archive change on its way
  const [savingExams, setSavingExams] = useState<ReadonlySet<string>>(new Set()); // subjects with a date on its way
  const switches = useRef(0); // rail switches so far, so a late failure knows its form is gone
  const editToggleRef = useRef<HTMLButtonElement>(null);
  const focusToggleNext = useRef(false); // set when the toggle should take focus after the next render
  const writes = useRef(0); // bumped by every change, so a refresh that started before one is dropped

  // a rail link switched the subject: start it fresh, without the last one's open forms, focus targets or undo note
  if (id !== shownId) {
    const next = readCache(id, subjects);
    setShownId(id);
    setSubject(next.subject);
    setSubjects(next.subjects);
    setTopics(next.topics ?? []);
    if (next.progress) setProgress(next.progress);
    setLoading(!next.ready);
    setTopicsFade(!next.ready);
    setLoadError("");
    setError("");
    setAdding(false);
    setName("");
    setHours("");
    setMinutes("");
    setLink("");
    setAddError("");
    setEditingId(null);
    setEditError("");
    setFocusId(null);
    setLastArchived(null);
    setEditing(false);
  }

  // runs after every render: the toggle may only mount once a restored topic is back in the list
  useEffect(() => {
    if (focusToggleNext.current) {
      focusToggleNext.current = false;
      editToggleRef.current?.focus();
    }
  });

  useEffect(() => {
    switches.current += 1;
  }, [id]);

  // a failed refresh behind content already on screen stays silent
  const failLoad = useEffectEvent((message: string) => {
    if (loading) setLoadError(message);
  });

  useEffect(() => {
    let ignore = false; // another subject (rail) or a retry took over
    const seen = writes.current;
    async function load() {
      try {
        // asked for alongside the subject list, but only used once the subject is found
        const topicsReply = Promise.all([
          apiFetch<Json<TopicsResponse>>(`/topics?subjectId=${id}`),
          apiFetch<Json<TopicProgressResponse>>("/progress/topics"),
        ]);
        topicsReply.catch(() => {});
        // there's no GET /subjects/:id, so find it in the full list
        const data = await apiFetch<Json<SubjectsResponse>>("/subjects");
        const found: Subject | undefined = data.subjects.find((s) => s.id === id);
        // a change made meanwhile is newer than these replies
        if (ignore || writes.current !== seen) return;
        setSubject(found ?? null);
        setSubjects(data.subjects.filter((s) => !s.is_archived));
        if (!found) return;

        const [topicData, progressData] = await topicsReply;
        if (ignore || writes.current !== seen) return;
        setTopics(topicData.topics);
        setProgress(progressData.topics);
        setLoadError("");
        saveCount(`topics:${id}`, topicData.topics.filter((t) => !t.is_archived).length);
      } catch (error) {
        if (!ignore) {
          failLoad(error instanceof Error ? error.message : "Could not load topics");
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [id, attempt]);

  function retry() {
    setLoadError(""); // a retry that finds the subject gone shows "Subject not found", not this error
    setLoading(true);
    setAttempt(attempt + 1);
  }

  // both copies of the date: the header's subject (only if still shown) and the rail's list
  function applyExamDate(subjectId: string, exam_date: string | null) {
    setSubject((prev) => (prev?.id === subjectId ? { ...prev, exam_date } : prev));
    setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, exam_date } : s)));
  }

  // optimistic, like the topic edits; the error is rethrown for ExamDate's alert
  async function saveExamDate(target: Subject, exam_date: string | null) {
    const startedAt = switches.current;
    setError("");
    markSavingExam(target.id, true);
    writes.current += 1;
    applyExamDate(target.id, exam_date);
    try {
      const data = await apiFetch<Json<SubjectResponse>>(`/subjects/${target.id}/exam-date`, {
        method: "PATCH",
        body: JSON.stringify({ exam_date }),
      });
      applyExamDate(target.id, data.subject.exam_date);
    } catch (error) {
      applyExamDate(target.id, target.exam_date);
      // the form that sent it went with the subject switch, so the page has to say it
      if (switches.current !== startedAt) {
        const reason = error instanceof Error ? error.message : "Try again.";
        setError(`Could not save the exam date for ${target.name}: ${reason}`);
      }
      throw error;
    } finally {
      markSavingExam(target.id, false);
    }
  }

  function actualSeconds(topicId: string) {
    return progress.find((p) => p.topic_id === topicId)?.actual_seconds ?? 0;
  }

  function toggleEditing() {
    setEditing(!editing);
    setEditingId(null); // leaving edit mode drops an open edit form
    setFocusId(null); // so entering edit mode doesn't pull focus to an old row
  }

  function replaceTopic(updated: Topic) {
    setTopics((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }

  function patchTopic(topicId: string, fields: Partial<Topic>) {
    setTopics((prev) => prev.map((t) => (t.id === topicId ? { ...t, ...fields } : t)));
  }

  function markSavingExam(subjectId: string, busy: boolean) {
    setSavingExams((prev) => {
      const next = new Set(prev);
      if (busy) next.add(subjectId);
      else next.delete(subjectId);
      return next;
    });
  }

  function markPending(topicId: string, busy: boolean) {
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(topicId);
      else next.delete(topicId);
      return next;
    });
  }

  function closeAdd() {
    setAdding(false);
    setName("");
    setHours("");
    setMinutes("");
    setLink("");
    setAddError("");
    addButtonRef.current?.focus();
  }

  // not optimistic: the new row needs the server's id
  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setAddError("");
    const estimated_hours = toHours(hours, minutes);
    const problem = hoursProblem(estimated_hours);
    if (problem) {
      setAddError(problem);
      return;
    }
    const study_url = toStudyUrl(link);
    if (link.trim() && !study_url) {
      setAddError(LINK_PROBLEM);
      document.getElementById("new-link")?.focus();
      return;
    }
    setSaving(true);
    writes.current += 1;
    try {
      const data = await apiFetch<Json<TopicResponse>>("/topics", {
        method: "POST",
        body: JSON.stringify({ subject_id: id, name, estimated_hours, study_url }),
      });
      // newest first, same as the server's ORDER BY created_at DESC
      setTopics((prev) => [data.topic, ...prev]);
      closeAdd();
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : "Could not add topic",
      );
    } finally {
      setSaving(false);
    }
  }

  function startEdit(topic: Topic) {
    if (pending.has(topic.id)) return; // the last edit is still on its way
    // split decimal hours back into whole hours and minutes (1.5 -> 1h 30m)
    const totalMinutes = Math.round(topic.estimated_hours * 60);
    setEditingId(topic.id);
    setEditName(topic.name);
    setEditHours(String(Math.floor(totalMinutes / 60)));
    setEditMinutes(String(totalMinutes % 60));
    setEditLink(topic.study_url ?? "");
    setEditError("");
  }

  function closeEdit() {
    setFocusId(editingId);
    setEditingId(null);
    setEditError("");
  }

  // optimistic: the form closes on the new values. The link has its own route, so either half can fail alone:
  // that half goes back to its old value and the form reopens with the whole draft
  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    setEditError("");
    const estimated_hours = toHours(editHours, editMinutes);
    const problem = hoursProblem(estimated_hours);
    if (problem) {
      setEditError(problem);
      return;
    }
    const study_url = toStudyUrl(editLink);
    if (editLink.trim() && !study_url) {
      setEditError(LINK_PROBLEM);
      document.getElementById("edit-link")?.focus();
      return;
    }
    const topicId = editingId;
    const before = topics.find((t) => t.id === topicId);
    if (!topicId || !before) return;
    const draft = { name: editName, hours: editHours, minutes: editMinutes, link: editLink };
    const linkBefore = before.study_url ?? null; // missing while the api is older
    const linkChanged = study_url !== linkBefore;
    writes.current += 1;
    markPending(topicId, true);
    replaceTopic({ ...before, name: draft.name.trim(), estimated_hours, study_url });
    closeEdit();
    const [details, linked] = await Promise.allSettled([
      apiFetch<Json<TopicResponse>>(`/topics/${topicId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: draft.name, estimated_hours }),
      }),
      linkChanged
        ? apiFetch<Json<TopicResponse>>(`/topics/${topicId}/study-url`, {
            method: "PATCH",
            body: JSON.stringify({ study_url }),
          })
        : null,
    ]);
    // each reply only updates what it saved: its copy of the other half may be from before
    const saved = details.status === "fulfilled" ? details.value.topic : before;
    patchTopic(topicId, { name: saved.name, estimated_hours: saved.estimated_hours });
    if (linked.status === "rejected") patchTopic(topicId, { study_url: linkBefore });
    else if (linked.value) patchTopic(topicId, { study_url: linked.value.topic.study_url });
    markPending(topicId, false);

    const problems: string[] = [];
    if (details.status === "rejected") problems.push(`Name and time not saved: ${reason(details)}`);
    if (linked.status === "rejected") problems.push(`Link not saved: ${reason(linked)}`);
    if (problems.length === 0) return;
    setEditingId(topicId);
    setEditName(draft.name);
    setEditHours(draft.hours);
    setEditMinutes(draft.minutes);
    setEditLink(draft.link);
    setEditError(problems.join(" "));
  }

  // optimistic: the row moves (and "Archived X. Undo" shows) at once; a failure moves it back
  async function toggleArchived(topic: Topic) {
    if (pending.has(topic.id)) return;
    const archiving = !topic.is_archived;
    const lastBefore = lastArchived;
    setError("");
    markPending(topic.id, true);
    writes.current += 1;
    replaceTopic({ ...topic, is_archived: archiving });
    if (archiving) {
      setLastArchived({ ...topic, is_archived: true });
    } else {
      setLastArchived(null);
      // the button pressed (Undo / Unarchive) disappears: focus the row's edit button, or the toggle outside edit mode
      if (editing) setFocusId(topic.id);
      else focusToggleNext.current = true;
    }
    try {
      const data = await apiFetch<Json<TopicResponse>>(`/topics/${topic.id}/archived`, {
        method: "PATCH",
        body: JSON.stringify({ is_archived: archiving }),
      });
      replaceTopic(data.topic);
    } catch (error) {
      replaceTopic(topic);
      setLastArchived(lastBefore);
      // the Undo that had focus is gone again: hand focus back to the returning row (or the toggle)
      if (archiving) {
        if (editing) setFocusId(topic.id);
        else focusToggleNext.current = true;
      }
      setError(
        error instanceof Error ? error.message : "Could not update the topic",
      );
      return;
    } finally {
      markPending(topic.id, false);
    }
    if (!archiving) {
      // /progress/topics leaves out archived topics, so an unarchived one needs its time again
      try {
        const progressData = await apiFetch<Json<TopicProgressResponse>>("/progress/topics");
        setProgress(progressData.topics);
      } catch {
        // the topic is restored; only its studied time is behind until the next visit
      }
    }
  }

  // an add or edit still on its way from the last subject (rail switch) must not land in this one
  const shown = topics.filter((t) => t.subject_id === id);
  const active = shown.filter((t) => t.is_archived === false);
  const archived = shown.filter((t) => t.is_archived === true);
  const totalEstimated = active.reduce(
    (sum, t) => sum + t.estimated_hours * 3600,
    0,
  );
  const totalActual = active.reduce((sum, t) => sum + actualSeconds(t.id), 0);

  const backIcon = (
    <Link
      to="/subjects"
      aria-label="Back to subjects"
      className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-xl text-ink transition hover:bg-sheet"
    >
      <CaretLeftIcon aria-hidden className="size-5" />
    </Link>
  );

  // the count line's boxes while the topics load: the count, then "+ Topic"
  const countSkeleton = (
    <>
      <SkeletonLine className="w-16 text-[13px]" />
      <Skeleton className="h-11 w-[5.5rem] shrink-0 rounded-2xl" />
    </>
  );

  const backLink = (
    <Link
      to="/subjects"
      className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ember-ink hover:underline"
    >
      <CaretLeftIcon aria-hidden className="size-5" />
      Back to subjects
    </Link>
  );

  if (loadError && !loading) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
        <title>Topics · StreakLy</title>
        <p role="alert" className={ALERT}>
          {loadError}
        </p>
        <button type="button" onClick={retry} className={`mt-3 ${BTN_QUIET}`}>
          Try again
        </button>
        <div>{backLink}</div>
      </main>
    );
  }

  if (!subject && !loading) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
        <title>Subject not found · StreakLy</title>
        <h1 className={PAGE_TITLE}>Subject not found</h1>
        <p className="mt-2 text-[15px] font-medium text-ink-2">
          It may have been removed, or the link is wrong.
        </p>
        {backLink}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:grid desk:grid-cols-12 desk:gap-x-6">
      <title>{subject ? `${subject.name} · StreakLy` : "Topics · StreakLy"}</title>
      {/* the rail only shows from 80rem: at 1024 the topic list needs the whole width or names break mid-word.
          It scrolls on its own when the list is taller than the window; the side padding keeps focus rings in view */}
      {subject ? (
        <nav
          aria-labelledby="subject-rail-label"
          className={`hidden desk:sticky desk:top-10 desk:-mx-1.5 desk:max-h-[calc(100dvh-5rem)] desk:self-start desk:overflow-y-auto desk:px-1.5 desk:pb-1.5 desk:min-[80rem]:col-span-3 desk:min-[80rem]:block ${headerFade ? FADE_IN : ""}`}
        >
          <p id="subject-rail-label" className="mb-2 px-3 text-[13px] font-bold text-ink-2">
            Your subjects
          </p>
          <ul className="flex flex-col gap-1">
            {subjects.map((s) => (
              <li key={s.id}>
                <Link
                  to={`/subjects/${s.id}`}
                  aria-current={s.id === subject.id ? "page" : undefined}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-[650] text-ink-2 hover:bg-sheet hover:text-ink aria-[current=page]:bg-sheet aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:ring-1 aria-[current=page]:ring-line"
                >
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${subjectDot(s.id)}`} />
                  <span className="min-w-0 break-words">{s.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <SkeletonRegion className="hidden desk:sticky desk:top-10 desk:-mx-1.5 desk:max-h-[calc(100dvh-5rem)] desk:self-start desk:overflow-y-auto desk:px-1.5 desk:pb-1.5 desk:min-[80rem]:col-span-3 desk:min-[80rem]:block">
          <p className="mb-2 px-3 text-[13px] font-bold text-ink-2">Your subjects</p>
          <ul className="flex flex-col gap-1">
            {Array.from({ length: lastCount("subjects", 4) }, (_, i) => (
              <li key={i} className="flex min-h-11 items-center gap-3 px-3">
                <Skeleton className="size-2 shrink-0 rounded-full" />
                <SkeletonLine className="w-28 text-[15px]" />
              </li>
            ))}
          </ul>
        </SkeletonRegion>
      )}
      {/* display:contents on phone; on desk the page sits beside the rail (full width below 80rem, where the rail hides) */}
      <div className="contents desk:col-span-12 desk:block desk:min-[80rem]:col-span-9">
        {/* the title gets the whole width; "+ Topic" sits on the count line so it never squeezes a long name */}
        {subject ? (
          <header className={`flex items-start gap-1.5 ${headerFade ? FADE_IN : ""}`}>
            {backIcon}
            <div className="min-w-0 flex-1 pt-1.5">
              <h1 className={PAGE_TITLE}>
                <span
                  aria-hidden
                  className={`mr-2.5 inline-block size-2.5 rounded-full align-middle ${subjectDot(subject.id)}`}
                />
                {subject.name}
              </h1>
              <div className="mt-1 flex items-center justify-between gap-3">
                {loading ? (
                  countSkeleton
                ) : (
                  <>
                    <p className="text-[13px] font-[550] text-ink-3">
                      {active.length} {active.length === 1 ? "topic" : "topics"}
                    </p>
                    <button
                      ref={addButtonRef}
                      type="button"
                      aria-label="Add topic"
                      aria-expanded={adding}
                      onClick={() => (adding ? closeAdd() : setAdding(true))}
                      className={`shrink-0 ${BTN_QUIET}`}
                    >
                      <PlusIcon aria-hidden className="size-5" />
                      Topic
                    </button>
                  </>
                )}
              </div>
            </div>
          </header>
        ) : (
          <SkeletonRegion className="flex items-start gap-1.5">
            {backIcon}
            <div className="min-w-0 flex-1 pt-1.5">
              <SkeletonLine className={`${PAGE_TITLE} w-56 max-w-full`} />
              <div className="mt-1 flex items-center justify-between gap-3">{countSkeleton}</div>
            </div>
          </SkeletonRegion>
        )}

        {!loading && subject && (
          <ExamDate
            key={subject.id}
            value={subject.exam_date}
            busy={savingExams.has(subject.id)}
            onSave={(examDate) => saveExamDate(subject, examDate)}
            className={`mt-5 ${topicsFade ? FADE_IN : ""}`}
          />
        )}

        {/* Add */}
        {adding && (
          <form
            onSubmit={handleAdd}
            className={`mt-4 flex flex-col gap-4 p-4 ${SHEET}`}
          >
            <h2 className={`${HEADING} text-[18px]`}>Add topic</h2>
            <div>
              <label htmlFor="topic-name" className="text-sm font-bold">
                Topic name
              </label>
              <input
                type="text"
                id="topic-name"
                value={name}
                placeholder="e.g. Limits"
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
                className={`mt-1.5 ${INPUT}`}
              />
            </div>
            <EstimateFields
              idPrefix="new"
              hours={hours}
              minutes={minutes}
              onHoursChange={setHours}
              onMinutesChange={setMinutes}
            />
            <LinkField
              id="new-link"
              value={link}
              errorId={addError === LINK_PROBLEM ? "add-error" : undefined}
              onChange={setLink}
            />
            {addError && (
              <p id="add-error" role="alert" className={ALERT}>
                {addError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {/* aria-disabled, not disabled: the button keeps focus while the add is on its way */}
              <button
                type="submit"
                aria-disabled={saving}
                className={`${BTN_PRIMARY} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
              >
                {saving ? "Adding…" : "Save"}
              </button>
              <button
                type="button"
                onClick={closeAdd}
                className={BTN_QUIET}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className={`mt-4 ${ALERT}`}>
            {error}
          </p>
        )}

        {/* always mounted so screen readers hear the change */}
        <div role="status">
          {lastArchived && (
            <div
              key={lastArchived.id}
              className={`mt-4 flex items-center gap-3 py-1.5 pr-1.5 pl-3.5 text-sm font-semibold ${SHEET}`}
            >
              <span className="min-w-0 flex-1 break-words">
                Archived {lastArchived.name}.
              </span>
              <button
                type="button"
                autoFocus
                aria-disabled={pending.has(lastArchived.id)}
                onClick={() => toggleArchived(lastArchived)}
                className={`${BTN_QUIET} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
              >
                Undo
              </button>
            </div>
          )}
        </div>

        {loading && (
          <>
            {/* the exam date card's box */}
            <SkeletonRegion>
              <Skeleton className="mt-5 h-27 rounded-[20px]" />
            </SkeletonRegion>

            <SkeletonRegion className={`mt-5 p-4 ${SHEET} desk:p-6`}>
              <div className="mb-3.5 grid grid-cols-2 gap-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-[3px] border-[1.5px] border-dashed border-indigo bg-indigo-wash"
                    />
                    Estimated
                  </p>
                  <SkeletonLine
                    className={`${HEADING} w-24 max-w-full text-[clamp(24px,7.5vw,28px)] leading-tight desk:w-44 desk:text-[56px]`}
                  />
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-[3px] bg-ember" />
                    Actual
                  </p>
                  <SkeletonLine
                    className={`${HEADING} w-24 max-w-full text-[clamp(24px,7.5vw,28px)] leading-tight desk:w-44 desk:text-[56px]`}
                  />
                </div>
              </div>
              <Skeleton className="h-2.5 rounded-[3px]" />
              <SkeletonLine className="mt-2.5 w-60 max-w-full text-[13px]" />
            </SkeletonRegion>

            {/* the list's boxes: the real heading and legend with the Edit button's slot, then the last visit's
                row count, each row with name + tag, meta line and bar (beside them on desk) */}
            <SkeletonRegion label="topics" className="mt-7 desk:mt-10">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className={`${HEADING} min-w-0 text-[18px] desk:text-xl`}>Topics</h2>
                <div aria-hidden className="hidden desk:ml-auto desk:block">
                  <BarLegend />
                </div>
                <span className="min-h-11 w-9 shrink-0" />
              </div>
              <ul className={SHEET}>
                {Array.from({ length: lastCount(`topics:${id}`, 4) }, (_, i) => (
                  <li
                    key={i}
                    className="border-line px-4 pt-3.5 pb-4 not-first:border-t desk:grid desk:grid-cols-[minmax(13rem,1fr)_minmax(0,1.4fr)] desk:items-center desk:gap-x-8"
                  >
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <SkeletonLine className="w-36 max-w-full" />
                      </div>
                      <Skeleton className="h-5.5 w-24 shrink-0 rounded-[7px]" />
                    </div>
                    <SkeletonLine className="mt-1 mb-2.5 w-44 max-w-full text-[13px] desk:mb-0" />
                    <div className="contents desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:block">
                      <Skeleton className="h-2.5 rounded-[3px]" />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3 desk:hidden">
                <BarLegend />
              </div>
            </SkeletonRegion>
          </>
        )}

        {/* Estimated vs actual for the whole subject */}
        {!loading && active.length > 0 && (
          <section
            aria-label="Estimated vs actual"
            className={`mt-5 p-4 ${SHEET} desk:p-6 ${topicsFade ? FADE_IN : ""}`}
          >
            {/* two equal columns + a size that shrinks a little, so "100h 00m" still fits at 320px */}
            <div className="mb-3.5 grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px] border-[1.5px] border-dashed border-indigo bg-indigo-wash"
                  />
                  Estimated
                </p>
                <p
                  className={`${HEADING} text-[clamp(24px,7.5vw,28px)] leading-tight break-words desk:text-[56px]`}
                >
                  {formatDuration(totalEstimated)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12.5px] font-[650] text-ink-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px] bg-ember"
                  />
                  Actual
                </p>
                <p
                  className={`${HEADING} text-[clamp(24px,7.5vw,28px)] leading-tight break-words desk:text-[56px]`}
                >
                  {formatDuration(totalActual)}
                </p>
              </div>
            </div>
            <ProgressBar
              estimatedSeconds={totalEstimated}
              actualSeconds={totalActual}
            />
            <p className="mt-2.5 text-[13px] font-[550] text-ink-3">
              {Math.round((totalActual / totalEstimated) * 100)}% of your
              estimate studied so far
            </p>
          </section>
        )}

        {/* Empty state */}
        {!loading && active.length === 0 && !adding && (
          <div className={`mt-5 ${topicsFade ? FADE_IN : ""}`}>
            <EmptyState
              title="No topics yet"
              action={
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className={BTN_PRIMARY}
                >
                  <PlusIcon aria-hidden className="size-5" />
                  Add topic
                </button>
              }
            >
              Add the topics this subject covers, each with a time estimate.
            </EmptyState>
          </div>
        )}

        {/* Active list */}
        {!loading && active.length > 0 && (
          <section aria-labelledby="topics-heading" className={`mt-7 desk:mt-10 ${topicsFade ? FADE_IN : ""}`}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 id="topics-heading" className={`${HEADING} min-w-0 text-[18px] desk:text-xl`}>
                Topics
              </h2>
              {/* on desk the legend sits by the heading; the copy under the list is hidden there.
                  Screen readers skip it: each row already reads its estimate and actual time */}
              <div aria-hidden className="hidden desk:ml-auto desk:block">
                <BarLegend />
              </div>
              <button
                ref={editToggleRef}
                type="button"
                onClick={toggleEditing}
                className="min-h-11 shrink-0 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
              >
                {editing ? "Done" : "Edit"}
              </button>
            </div>
            <ul className={SHEET}>
              {active.map((topic) => {
                const estimated = topic.estimated_hours * 3600;
                const actual = actualSeconds(topic.id);

                return editingId === topic.id ? (
                  <li
                    key={topic.id}
                    className="border-line p-3.5 not-first:border-t"
                  >
                    <form onSubmit={handleEdit} className="flex flex-col gap-4">
                      <div>
                        <label htmlFor="edit-name" className="text-sm font-bold">
                          Topic name
                        </label>
                        <input
                          type="text"
                          id="edit-name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                          autoFocus
                          className={`mt-1.5 ${INPUT}`}
                        />
                      </div>
                      <EstimateFields
                        idPrefix="edit"
                        hours={editHours}
                        minutes={editMinutes}
                        onHoursChange={setEditHours}
                        onMinutesChange={setEditMinutes}
                      />
                      <LinkField
                        id="edit-link"
                        value={editLink}
                        errorId={editError === LINK_PROBLEM ? "edit-error" : undefined}
                        onChange={setEditLink}
                      />
                      {editError && (
                        <p id="edit-error" role="alert" className={ALERT}>
                          {editError}
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button type="submit" className={BTN_PRIMARY}>
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={closeEdit}
                          className={BTN_QUIET}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </li>
                ) : (
                  <li
                    key={topic.id}
                    className="border-line px-4 pt-3.5 pb-4 not-first:border-t desk:grid desk:grid-cols-[minmax(13rem,1fr)_minmax(0,1.4fr)] desk:items-center desk:gap-x-8"
                  >
                    {/* name + status on one line, meta below, bar last (Ember Evolved .topic);
                        while editing the icons take the tag's place, pulled in so the row keeps its height */}
                    <div className="flex items-center gap-2 desk:flex-wrap">
                      {/* desk: a long name takes its own line and the tag drops below, instead of breaking mid-word */}
                      <span className="min-w-0 flex-1 text-base font-bold break-words desk:basis-auto">
                        {topic.name}
                      </span>
                      {editing ? (
                        <div className="-my-2.5 -mr-2 flex shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${topic.name}`}
                            autoFocus={focusId === topic.id}
                            aria-disabled={pending.has(topic.id)}
                            onClick={() => startEdit(topic)}
                            className={`${ICON_BTN} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
                          >
                            <PencilSimpleIcon aria-hidden className="size-5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Archive ${topic.name}`}
                            onClick={() => toggleArchived(topic)}
                            className={ICON_BTN}
                          >
                            <ArchiveIcon aria-hidden className="size-5" />
                          </button>
                        </div>
                      ) : (
                        <span className="shrink-0">
                          <StatusTag
                            estimatedSeconds={estimated}
                            actualSeconds={actual}
                          />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 mb-2.5 text-[13px] font-[550] text-ink-3 desk:mb-0">
                      Est {formatDuration(estimated)} · Actual{" "}
                      {formatDuration(actual)}
                    </p>
                    <div className="contents desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:block">
                      <ProgressBar
                        estimatedSeconds={estimated}
                        actualSeconds={actual}
                      />
                    </div>
                    <NotesLink
                      url={topic.study_url}
                      topicName={topic.name}
                      className="mt-1 -mb-2 text-ember-ink desk:justify-self-start"
                    />
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 desk:hidden">
              <BarLegend />
            </div>
          </section>
        )}

        {/* Archived */}
        {!loading && archived.length > 0 && (
          <details className="group mt-3.5">
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2.5 rounded-lg px-1 text-[15px] font-[650] text-ink-2 hover:text-ink">
              <ArchiveIcon aria-hidden className="size-5" />
              Archived topics ({archived.length})
              <CaretDownIcon
                aria-hidden
                className="ml-auto size-5 transition group-open:rotate-180"
              />
            </summary>
            <ul className="mt-1 flex flex-col gap-2">
              {archived.map((topic) => (
                <li
                  key={topic.id}
                  className="flex items-center gap-3 rounded-2xl border border-dashed border-line-2 py-2 pr-2 pl-4"
                >
                  <span className="min-w-0 flex-1 font-semibold break-words text-ink-3">
                    {topic.name}
                  </span>
                  <button
                    type="button"
                    aria-disabled={pending.has(topic.id)}
                    onClick={() => toggleArchived(topic)}
                    className={`text-sm ${BTN_QUIET} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
                  >
                    Unarchive
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </main>
  );
}
