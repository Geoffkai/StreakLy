import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { PlayIcon, PlusIcon, TimerIcon } from "@phosphor-icons/react";
import { apiFetch, cachedGet } from "../lib/api";
import type {
  CalendarResponse,
  Json,
  PlanItemResponse,
  PlanResponse,
  ProfileResponse,
  SessionResponse,
  SessionsResponse,
  StreakResponse,
  SubjectResponse,
  SubjectsResponse,
  TopicNoteResponse,
  TopicProgressResponse,
  TopicResponse,
} from "../../../server/src/contract/api";
import { formatDuration, localToday } from "../lib/dates";
import { rankTopics } from "../lib/priority";
import { lastCount, saveCount } from "../lib/listCount";
import { claimChime, SAVE_SOUND_KEY } from "../lib/sound/chimeSchedule";
import { playEffect } from "../lib/sound/engine";
import { saveSoundFor, type SaveSource } from "../lib/sound/saveSound";
import { ALERT, BTN_PRIMARY, BTN_QUIET, FADE_IN, HEADING, PAGE_TITLE, SHEET } from "../components/ui/classes";
import { Skeleton, SkeletonLine, SkeletonRegion } from "../components/ui/Skeleton";
import { subjectDot } from "../components/ui/subjectColor";
import NotesLink from "../components/topics/NotesLink";
import StreakBadge from "../components/today/StreakBadge";
import WeekStrip, { WeekStripSkeleton } from "../components/today/WeekStrip";
import PlanList, { PlanListSkeleton } from "../components/today/PlanList";
import StudyNext from "../components/today/StudyNext";
import TopicSelect from "../components/today/TopicSelect";
import ManualEntry from "../components/today/ManualEntry";
import FocusView, { type FocusMode } from "../components/today/FocusView";
import QuickStart, { type Subject } from "../components/today/QuickStart";
import SavedCard, { type Saved } from "../components/today/SavedCard";
import InstallCard from "../components/install/InstallCard";
import {
  addDays,
  fromLocalDate,
  isDone,
  isOvernight,
  readPomodoro,
  readRunningTimer,
  saveRunningTimer,
  type CalendarDay,
  type NewSession,
  type PlanItem,
  type Session,
  type Streak,
  type Topic,
} from "../components/today/shared";

// the exact paths, so cachedGet finds what the last visit fetched
const streakPath = (today: string) => `/progress/streak?today=${today}`;
const weekPath = (today: string) => `/progress/calendar?from=${addDays(today, -6)}&to=${today}`;
const planPath = (today: string) => `/plans/${today}`;
const sessionsPath = (today: string) => `/sessions?from=${today}&to=${today}`;

const STILL_SAVING = "Still saving that topic, try again.";

// all five replies or none: a half-cached page would mix old and new numbers
function cachedToday(today: string) {
  const streak = cachedGet<Json<StreakResponse>>(streakPath(today));
  const week = cachedGet<Json<CalendarResponse>>(weekPath(today));
  const plan = cachedGet<Json<PlanResponse>>(planPath(today));
  const topics = cachedGet<Json<TopicProgressResponse>>("/progress/topics");
  const sessions = cachedGet<Json<SessionsResponse>>(sessionsPath(today));
  if (!streak || !week || !plan || !topics || !sessions) return undefined;
  return {
    streak: streak.streak,
    days: week.days,
    plan: plan.plan.items,
    topics: topics.topics,
    sessions: sessions.sessions,
  };
}

// a stopwatch or pomodoro already running, from before a refresh or in another tab
function runningFocus(): { topicId: string; mode: FocusMode } | null {
  const timer = readRunningTimer();
  if (timer) return { topicId: timer.topicId, mode: "timer" };
  const pomodoro = readPomodoro();
  return pomodoro ? { topicId: pomodoro.topicId, mode: "pomodoro" } : null;
}

const activeSubjects = (data: Json<SubjectsResponse> | null | undefined) =>
  data?.subjects.filter((s) => !s.is_archived) ?? [];

// an older API sends no study time
const studyTimeOf = (data: Json<ProfileResponse> | null | undefined) =>
  data ? (data.profile.study_time ?? null) : undefined;

export default function Today() {
  const today = localToday();
  const location = useLocation();
  const openTimerAsked = (location.state as { openTimer?: boolean } | null)?.openTimer === true;
  const [cached] = useState(() => cachedToday(today));
  const [streak, setStreak] = useState<Streak>(
    cached?.streak ?? { current: 0, longest: 0, studied_today: false, spare_days: [] },
  );
  const [days, setDays] = useState<CalendarDay[]>(cached?.days ?? []);
  const [plan, setPlan] = useState<PlanItem[]>(cached?.plan ?? []);
  const [topics, setTopics] = useState<Topic[]>(cached?.topics ?? []);
  const [todaySessions, setTodaySessions] = useState<Session[]>(cached?.sessions ?? []);
  // undefined while unknown: a failed /me just shows no study time
  const [studyTime, setStudyTime] = useState<string | null | undefined>(() =>
    studyTimeOf(cachedGet<Json<ProfileResponse>>("/me")),
  );
  // only used with no topics, to offer a subject for the first one
  const [subjects, setSubjects] = useState<Subject[]>(() =>
    activeSubjects(cachedGet<Json<SubjectsResponse>>("/subjects")),
  );
  const [loading, setLoading] = useState(!cached); // with the last visit's data: no skeleton, a silent refresh
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(""); // e.g. "Break over…" or "Note saved."
  const [chosenTopicId, setChosenTopicId] = useState("");
  const [changing, setChanging] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null); // the last session, for the saved card
  // a stopwatch or pomodoro left running (refresh, other tab) comes back with the page
  const [focus, setFocus] = useState(runningFocus);
  // it stays minimised (the running-session bar opens it) unless the bar asked, or it ran overnight
  const [minimised, setMinimised] = useState(() => {
    const timer = readRunningTimer();
    return !openTimerAsked && !(timer && isOvernight(timer.startedAt));
  });
  const [focusNotice, setFocusNotice] = useState("");
  const [seenLocationKey, setSeenLocationKey] = useState(location.key);
  const startRef = useRef<HTMLButtonElement>(null);
  const manualButtonRef = useRef<HTMLButtonElement>(null);
  const savedCardRef = useRef<HTMLDivElement>(null);
  const editing = useRef(false); // one of the saved card's forms is open
  const waiting = useRef<Saved | null>(null); // saved meanwhile: shown once that form closes
  const streakAsks = useRef(0); // so a slow streak reply can't undo a newer one
  const writes = useRef(0); // bumped by every change, so a refresh that started before one is dropped
  // topics with a plan write on its way: the plan list and the priorities can't race on one topic
  const planPending = useRef(new Set<string>());
  // content that replaces a skeleton fades in; a cached revisit just appears
  const fadeIn = cached ? "" : FADE_IN;

  // the running-session bar was tapped while already on Today: open the timer
  if (location.key !== seenLocationKey) {
    setSeenLocationKey(location.key);
    if (openTimerAsked) setMinimised(false);
  }

  useEffect(() => {
    const seen = writes.current;
    async function load() {
      try {
        const [streakData, calendarData, planData, topicData, sessionData, profileData] = await Promise.all([
          apiFetch<Json<StreakResponse>>(streakPath(today)),
          apiFetch<Json<CalendarResponse>>(weekPath(today)),
          apiFetch<Json<PlanResponse>>(planPath(today)),
          apiFetch<Json<TopicProgressResponse>>("/progress/topics"),
          apiFetch<Json<SessionsResponse>>(sessionsPath(today)),
          apiFetch<Json<ProfileResponse>>("/me").catch(() => null),
        ]);
        // asked for, not read from the cache: any write empties it. a failure just offers no subjects
        const noTopics = topicData.topics.length === 0;
        const subjectData = noTopics ? await apiFetch<Json<SubjectsResponse>>("/subjects").catch(() => null) : null;
        // a change made meanwhile is newer than these replies
        if (writes.current !== seen) return;
        if (noTopics) setSubjects(activeSubjects(subjectData));
        setStreak(streakData.streak);
        setDays(calendarData.days);
        setPlan(planData.plan.items);
        setTopics(topicData.topics);
        setTodaySessions(sessionData.sessions);
        setStudyTime(studyTimeOf(profileData));
        saveCount(`plan:${today}`, planData.plan.items.length);
      } catch (error) {
        // the last visit's data stays on screen when only the silent refresh fails
        if (!cached) setError(error instanceof Error ? error.message : "Could not load today");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [today, reloadKey, cached]);

  function retryLoad() {
    setError("");
    setLoading(true);
    setReloadKey(reloadKey + 1);
  }

  function studiedToday(topicId: string) {
    return todaySessions
      .filter((s) => s.topic_id === topicId)
      .reduce((sum, s) => sum + s.duration_seconds, 0);
  }

  // next up: the first plan item not done yet; with the plan empty or done, the best-ranked topic outside it
  const nextPlanned = plan.find((i) => !isDone(studiedToday(i.topic_id), i.estimated_hours * 3600));
  const planDone = plan.length > 0 && !nextPlanned;
  const unplanned = topics.find((t) => !plan.some((i) => i.topic_id === t.topic_id));
  const ranked = nextPlanned ? undefined : rankTopics(topics, today, new Set(plan.map((i) => i.topic_id)))[0];
  const suggestedId = nextPlanned?.topic_id ?? ranked?.topic.topic_id ?? unplanned?.topic_id;
  const nextTopicId = chosenTopicId || suggestedId || topics[0]?.topic_id || "";
  const nextTopic = topics.find((t) => t.topic_id === nextTopicId);
  const showPlanDone = planDone && !chosenTopicId && !unplanned;
  // why it was suggested; a topic the user picked needs no reason
  const fromPlan = nextPlanned?.topic_id === nextTopicId;
  const rankedReason = ranked?.topic.topic_id === nextTopicId ? ranked.reason : "";
  const reason = chosenTopicId ? "" : fromPlan ? "From today's plan" : rankedReason;
  const paused = streak.current === 0 && streak.longest > 0;

  async function saveSession(body: NewSession, source: SaveSource = "focus") {
    writes.current += 1;
    // read before the optimistic setStreak below, which flips it
    const studiedTodayBefore = streak.studied_today;
    const data = await apiFetch<Json<SessionResponse>>("/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const session: Session = data.session;
    try {
      const { sound, delayMs } = saveSoundFor({
        source,
        startedAt: body.started_at,
        endedAt: body.ended_at,
        localDate: session.local_date,
        today,
        studiedTodayBefore,
        now: Date.now(),
      });
      // the same block saved from a second tab plays nothing
      if (sound && claimChime(`save:${body.started_at}|${body.ended_at}`, localStorage, SAVE_SOUND_KEY)) {
        playEffect(sound, delayMs);
      }
    } catch {
      // sound is optional; a storage error must never fail a save the server already made
    }
    if (session.local_date === today) {
      setTodaySessions((prev) => [...prev, session]);
      // "day counted": light today's square and count the day now; the refetch below confirms it
      setDays((prev) =>
        prev.some((d) => d.date === today)
          ? prev.map((d) => (d.date === today ? { ...d, total_seconds: d.total_seconds + session.duration_seconds } : d))
          : [...prev, { date: today, total_seconds: session.duration_seconds }],
      );
      setStreak((prev) =>
        prev.studied_today
          ? prev
          : {
              ...prev,
              current: prev.current + 1,
              longest: Math.max(prev.longest, prev.current + 1),
              studied_today: true,
            },
      );
    }
    // any day's session counts towards the ranking
    setTopics((prev) =>
      prev.map((t) =>
        t.topic_id === session.topic_id
          ? {
              ...t,
              actual_seconds: t.actual_seconds + session.duration_seconds,
              last_studied:
                t.last_studied != null && t.last_studied > session.local_date ? t.last_studied : session.local_date,
              // a note is for one session: the first that starts after it was written (the server hides it too)
              ...(t.next_note_at && Date.parse(session.started_at) > Date.parse(t.next_note_at)
                ? { next_note: null, next_note_at: null }
                : {}),
            }
          : t,
      ),
    );
    setNotice("");
    // a Pomodoro block can save while the last card's controls are in use
    const takeFocus = savedCardRef.current?.contains(document.activeElement) ?? false;
    const next = { session, streakBehind: false, takeFocus };
    if (editing.current) waiting.current = next;
    else setSaved(next);
    // not awaited: the timer clears its stored start once this returns, and a reload before that would bring it back
    void refreshStreak();
  }

  // the streak and week strip are worked out by the server, so ask again after a change
  async function refreshStreak() {
    const ask = ++streakAsks.current;
    let streakBehind = false;
    try {
      const [streakData, calendarData] = await Promise.all([
        apiFetch<Json<StreakResponse>>(streakPath(today)),
        apiFetch<Json<CalendarResponse>>(weekPath(today)),
      ]);
      if (ask !== streakAsks.current) return;
      setStreak(streakData.streak);
      setDays(calendarData.days);
    } catch {
      if (ask !== streakAsks.current) return;
      streakBehind = true; // the session is saved; only the streak display is behind
    }
    setSaved((prev) => prev && { ...prev, streakBehind });
  }

  // shortens a saved session; the error is left to the card, which keeps the typed minutes
  async function adjustSession(session: Session, seconds: number) {
    writes.current += 1;
    const data = await apiFetch<Json<SessionResponse>>(`/sessions/${session.id}/duration`, {
      method: "PATCH",
      body: JSON.stringify({ duration_seconds: seconds }),
    });
    const adjusted: Session = data.session;
    const cut = session.duration_seconds - adjusted.duration_seconds;
    setTodaySessions((prev) => prev.map((s) => (s.id === adjusted.id ? adjusted : s)));
    setDays((prev) =>
      prev.map((d) => (d.date === adjusted.local_date ? { ...d, total_seconds: d.total_seconds - cut } : d)),
    );
    setTopics((prev) =>
      prev.map((t) => (t.topic_id === adjusted.topic_id ? { ...t, actual_seconds: t.actual_seconds - cut } : t)),
    );
    setSaved((prev) => (prev?.session.id === adjusted.id ? { ...prev, session: adjusted } : prev));
    // replaces a reply still on its way from the save, which has the longer time
    void refreshStreak();
  }

  // an empty note removes it; the error is left to the card
  async function saveNote(topicId: string, note: string) {
    writes.current += 1;
    setNotice("");
    try {
      const data = await apiFetch<Json<TopicNoteResponse>>(`/topics/${topicId}/next-note`, {
        method: "PATCH",
        body: JSON.stringify({ next_note: note || null }),
      });
      setTopics((prev) => prev.map((t) => (t.topic_id === topicId ? { ...t, ...data.note } : t)));
      if (editing.current) setNotice(note ? "Note saved." : "Note removed.");
    } catch (error) {
      // the card was closed meanwhile, and the form with it
      if (!editing.current) setNotice(note ? `Your note wasn't saved: ${note}` : "Your note wasn't removed.");
      throw error;
    }
  }

  function handleEditing(open: boolean) {
    editing.current = open;
    if (open || !waiting.current) return;
    setSaved({ ...waiting.current, takeFocus: true });
    waiting.current = null;
  }

  function clearSaved() {
    editing.current = false;
    waiting.current = null;
    setSaved(null);
  }

  async function addSubject(name: string) {
    writes.current += 1;
    try {
      const data = await apiFetch<Json<SubjectResponse>>("/subjects", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setSubjects((prev) => [data.subject, ...prev]);
      return data.subject;
    } catch (error) {
      // it may exist already (another tab, or a reply that got lost): ask again so it can be picked
      const seen = writes.current;
      apiFetch<Json<SubjectsResponse>>("/subjects")
        .then((list) => writes.current === seen && setSubjects(activeSubjects(list)))
        .catch(() => {});
      throw error;
    }
  }

  async function startFirstTopic(subject: Subject, name: string, estimated_hours: number) {
    writes.current += 1;
    const { topic } = await apiFetch<Json<TopicResponse>>("/topics", {
      method: "POST",
      body: JSON.stringify({ subject_id: subject.id, name, estimated_hours }),
    }).catch((error) => {
      // it may be saved with the reply lost: show it then, or every retry says it already exists
      const seen = writes.current;
      apiFetch<Json<TopicProgressResponse>>("/progress/topics")
        .then((list) => writes.current === seen && setTopics(list.topics))
        .catch(() => {});
      throw error;
    });
    setTopics((prev) => [
      ...prev,
      {
        topic_id: topic.id,
        topic_name: topic.name,
        subject_id: subject.id,
        subject_name: subject.name,
        estimated_hours: topic.estimated_hours,
        actual_seconds: 0,
        units: subject.units,
        exam_date: subject.exam_date,
        last_studied: null,
        study_url: null,
        next_note: null,
        next_note_at: null,
      },
    ]);
    startTimer(topic.id, topic.name);
  }

  // optimistic: the row is built from the topic and shows at once, then the server's item replaces it.
  // On failure the change is undone and the error rethrown for the caller's alert
  async function addPlanItem(topicId: string) {
    const topic = topics.find((t) => t.topic_id === topicId);
    if (!topic) return;
    if (planPending.current.has(topicId)) throw new Error(STILL_SAVING);
    if (plan.some((i) => i.topic_id === topicId)) return;
    planPending.current.add(topicId);
    writes.current += 1;
    const { topic_name, subject_id, subject_name, estimated_hours } = topic;
    setPlan((prev) => [...prev, { topic_id: topicId, topic_name, subject_id, subject_name, estimated_hours }]);
    try {
      const data = await apiFetch<Json<PlanItemResponse>>(`/plans/${today}/items`, {
        method: "POST",
        body: JSON.stringify({ topic_id: topicId }),
      });
      setPlan((prev) => prev.map((i) => (i.topic_id === topicId ? data.item : i)));
    } catch (error) {
      setPlan((prev) => prev.filter((i) => i.topic_id !== topicId));
      throw error;
    } finally {
      planPending.current.delete(topicId);
    }
  }

  async function removePlanItem(topicId: string) {
    const index = plan.findIndex((i) => i.topic_id === topicId);
    if (index === -1) return;
    if (planPending.current.has(topicId)) throw new Error(STILL_SAVING);
    const item = plan[index];
    planPending.current.add(topicId);
    writes.current += 1;
    setPlan((prev) => prev.filter((i) => i.topic_id !== topicId));
    try {
      await apiFetch<null>(`/plans/${today}/items/${topicId}`, { method: "DELETE" });
    } catch (error) {
      setPlan((prev) => [...prev.slice(0, index), item, ...prev.slice(index)]); // back where it was
      throw error;
    } finally {
      planPending.current.delete(topicId);
    }
  }

  // one tap from Today starts the clock; only one session runs at a time
  function startTimer(topicId: string, topicName = topics.find((t) => t.topic_id === topicId)?.topic_name) {
    // another tab may have started one since this page opened; starting here would overwrite it
    const current = focus ?? runningFocus();
    if (current) {
      setFocus(current);
      if (topicId !== current.topicId) {
        const running = topics.find((t) => t.topic_id === current.topicId)?.topic_name ?? "the running session";
        setFocusNotice(`Stop or discard ${running} first.`);
      }
      setMinimised(false);
      return;
    }
    saveRunningTimer({ topicId, topicName, startedAt: new Date().toISOString() });
    setNotice("");
    clearSaved(); // the card belongs to the last session, not the new one
    setFocusNotice("");
    setFocus({ topicId, mode: "timer" });
    setMinimised(false);
  }

  function openPomodoro() {
    if (!focus) {
      setNotice("");
      clearSaved();
      setFocusNotice("");
      setFocus({ topicId: nextTopicId, mode: "pomodoro" });
    }
    setMinimised(false);
  }

  function minimiseFocus() {
    setMinimised(true);
    setFocusNotice("");
  }

  function closeFocus() {
    setFocus(null);
    setMinimised(false);
    setFocusNotice("");
  }

  function closeManual() {
    setManualOpen(false);
    manualButtonRef.current?.focus(); // the form took focus with it
  }

  const dateLine = fromLocalDate(today).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16">
      <title>Today · StreakLy</title>
      {/* date eyebrow + "Today" (Brand & UI); the badge never squeezes the title */}
      <header className="flex items-center justify-between gap-3 pb-5">
        <div className="min-w-0">
          <p className="text-[13px] font-bold tracking-[0.08em] break-words text-ink-2 uppercase">
            {dateLine}
          </p>
          <h1 className={PAGE_TITLE}>Today</h1>
        </div>
        {loading ? (
          <SkeletonRegion className="shrink-0">
            <Skeleton className="h-11 w-[5.5rem] rounded-full" />
          </SkeletonRegion>
        ) : (
          !error && <StreakBadge streak={streak} className={fadeIn} />
        )}
      </header>

      <SavedCard
        cardRef={savedCardRef}
        notice={notice}
        saved={saved}
        topicName={topics.find((t) => t.topic_id === saved?.session.topic_id)?.topic_name ?? "your topic"}
        today={today}
        note={topics.find((t) => t.topic_id === saved?.session.topic_id)?.next_note ?? ""}
        onAdjust={adjustSession}
        onSaveNote={saveNote}
        onEditing={handleEditing}
        onClose={() => {
          setNotice("");
          clearSaved();
          startRef.current?.focus(); // the card took focus with it
        }}
      />

      {loading ? (
        <SkeletonRegion
          label="today"
          className="contents desk:grid desk:grid-cols-12 desk:grid-rows-[auto_1fr] desk:gap-x-6 desk:gap-y-8"
        >
          <div className="contents desk:col-span-7 desk:row-start-1 desk:block">
            <WeekStripSkeleton />
          </div>
          <div className="contents desk:col-span-5 desk:col-start-8 desk:row-span-2 desk:row-start-1 desk:block">
            <NextUpSkeleton />
          </div>
          <div className="contents desk:col-span-7 desk:row-start-2 desk:block desk:*:mt-0">
            <PlanListSkeleton count={lastCount(`plan:${today}`, 0)} />
          </div>
        </SkeletonRegion>
      ) : error ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className={`w-full ${ALERT}`}>
            {error}
          </p>
          <button type="button" onClick={retryLoad} className={BTN_QUIET}>
            Try again
          </button>
        </div>
      ) : (
        // display:contents on phone, so these wrappers draw no box and the stacked order is unchanged
        <div className="contents desk:grid desk:grid-cols-12 desk:grid-rows-[auto_1fr] desk:gap-x-6 desk:gap-y-8">
          <div className="contents desk:col-span-7 desk:row-start-1 desk:block">
            <WeekStrip today={today} days={days} streak={streak} className={fadeIn} />
          </div>

          {topics.length === 0 ? (
            <div className={`mt-7 desk:col-span-5 desk:col-start-8 desk:row-start-1 desk:mt-0 ${fadeIn}`}>
              <QuickStart subjects={subjects} onAddSubject={addSubject} onStart={startFirstTopic} />
            </div>
          ) : (
            <>
              {/* right column on desk; it comes before the plan in the DOM so Tab reaches Start session first */}
              <div className="contents desk:col-span-5 desk:col-start-8 desk:row-span-2 desk:row-start-1 desk:block">
                {/* the next action leads, right under the week (Ember Evolved .next card); the plan follows */}
                <section aria-labelledby="next-heading" className={`mt-4 flex flex-col gap-3 p-4 ${SHEET} desk:mt-0 ${fadeIn}`}>
                  {paused ? (
                    <>
                      <h2 id="next-heading" className={`${HEADING} text-[18px] leading-tight`}>
                        Welcome back
                      </h2>
                      <p className="-mt-1 text-[15px] text-ink-2">
                        Your past days are still on your calendar. Any session today starts a new streak.
                      </p>
                    </>
                  ) : (
                    <h2 id="next-heading" className={`${HEADING} text-[18px] leading-tight break-words`}>
                      {showPlanDone ? "Plan done. Today counts." : `Next up: ${nextTopic?.topic_name}`}
                    </h2>
                  )}

                  {/* the topic picker stays out of the way until asked for: Change → pick → Start (NFR_2) */}
                  <div className="-mt-2 flex items-center justify-between gap-2">
                    <p className="min-w-0 text-[13px] font-medium break-words text-ink-3">
                      {nextTopic && (
                        <span
                          aria-hidden
                          className={`mr-1.5 inline-block size-2 rounded-full align-[0.05em] ${subjectDot(nextTopic.subject_id)}`}
                        />
                      )}
                      {paused || showPlanDone ? `${nextTopic?.topic_name} · ` : ""}
                      {nextTopic?.subject_name} · Est {formatDuration((nextTopic?.estimated_hours ?? 0) * 3600)}
                      {reason && <span className="block text-ink-2">{reason}</span>}
                    </p>
                    <button
                      type="button"
                      aria-expanded={changing}
                      aria-controls="next-topic-picker"
                      onClick={() => setChanging(!changing)}
                      className="min-h-11 shrink-0 cursor-pointer rounded-lg px-1 text-sm font-bold text-ember-ink hover:underline"
                    >
                      {changing ? "Done" : "Change topic"}
                    </button>
                  </div>
                  {nextTopic && (
                    <NotesLink
                      url={nextTopic.study_url}
                      topicName={nextTopic.topic_name}
                      className="-my-2 self-start text-ember-ink"
                    />
                  )}
                  {/* one message at a time: the comeback words above, else the note, else the study time */}
                  {!paused &&
                    (nextTopic?.next_note ? (
                      <p className="text-[15px] font-medium break-words text-ink">
                        <span className="font-bold">Your note:</span> {nextTopic.next_note}
                      </p>
                    ) : studyTime && !streak.studied_today ? (
                      <p className="text-[15px] font-medium break-words text-ink-2">
                        <span className="font-bold">Your study time:</span> {studyTime}
                      </p>
                    ) : studyTime === null && streak.studied_today ? (
                      <Link
                        to="/profile#study-time"
                        className="-my-2 inline-flex min-h-11 items-center self-start text-sm font-bold text-ember-ink hover:underline"
                      >
                        Pick a study time
                      </Link>
                    ) : null)}
                  <div id="next-topic-picker">
                    {changing && (
                      <TopicSelect
                        id="next-topic"
                        label="Topic to study"
                        topics={topics}
                        value={nextTopicId}
                        onChange={setChosenTopicId}
                        hideLabel
                        autoFocus
                      />
                    )}
                  </div>

                  <button
                    ref={startRef}
                    type="button"
                    onClick={() => startTimer(nextTopicId)}
                    className={`${BTN_PRIMARY} w-full py-3 leading-tight`}
                  >
                    {/* the heading right above names the topic, so the button stays short */}
                    <PlayIcon aria-hidden className="size-5 shrink-0" />
                    Start session
                  </button>
                  {/* two equal columns that may wrap a label to two lines; nothing gets wider than the phone.
                      The desk right column is too narrow for two until 80rem, so they stack there first */}
                  <div className="grid grid-cols-2 gap-2 desk:grid-cols-1 desk:min-[80rem]:grid-cols-2">
                    <button
                      type="button"
                      onClick={openPomodoro}
                      className={`${BTN_QUIET} min-h-12 px-3 text-sm leading-tight`}
                    >
                      <TimerIcon aria-hidden className="size-5 shrink-0" />
                      <span className="min-w-0 break-words">Pomodoro</span>
                    </button>
                    <button
                      ref={manualButtonRef}
                      type="button"
                      aria-expanded={manualOpen}
                      onClick={() => setManualOpen(!manualOpen)}
                      className={`${BTN_QUIET} min-h-12 px-3 text-sm leading-tight`}
                    >
                      <PlusIcon aria-hidden className="size-5 shrink-0" />
                      <span className="min-w-0 break-words">Log past session</span>
                    </button>
                  </div>
                </section>

                {manualOpen && (
                  <ManualEntry
                    topics={topics}
                    defaultTopicId={nextTopicId}
                    today={today}
                    onSave={(s) => saveSession(s, "manual")}
                    onClose={closeManual}
                  />
                )}

                {paused && (
                  <p className="mt-4.5 text-center text-[13px] font-medium text-ink-3 desk:text-left">
                    Your longest streak is still {streak.longest}{" "}
                    {streak.longest === 1 ? "day" : "days"}.
                  </p>
                )}
              </div>

              {/* PlanList's own mt-7 is dropped on desk; the grid's row gap spaces it from the week */}
              <div className="contents desk:col-span-7 desk:row-start-2 desk:block desk:*:first:mt-0">
                <PlanList
                  items={plan}
                  topics={topics}
                  studiedToday={studiedToday}
                  onAdd={addPlanItem}
                  onRemove={removePlanItem}
                  onStart={startTimer}
                  className={fadeIn}
                />
                <StudyNext
                  topics={topics}
                  plan={plan}
                  today={today}
                  nextUpId={showPlanDone ? "" : nextTopicId}
                  onAdd={addPlanItem}
                  className={fadeIn}
                />
              </div>
            </>
          )}

          {focus && (
            <FocusView
              topicId={focus.topicId}
              topic={topics.find((t) => t.topic_id === focus.topicId)}
              initialMode={focus.mode}
              hidden={minimised}
              notice={focusNotice}
              fallbackFocus={startRef}
              onSave={saveSession}
              onNotice={setNotice}
              onMinimise={minimiseFocus}
              onClose={closeFocus}
            />
          )}
        </div>
      )}

      {/* after the day's work, not above it, and only once they've studied a day: a tip, not a gate */}
      {!loading && !error && streak.longest > 0 && <InstallCard className="mt-8" />}
    </main>
  );
}

// the Next up card's boxes: heading, meta line + "Change topic", the empty picker slot (it takes a flex gap
// of its own), the Start button and the two quiet buttons
function NextUpSkeleton() {
  return (
    <div className={`mt-4 flex flex-col gap-3 p-4 ${SHEET} desk:mt-0`}>
      <SkeletonLine className={`${HEADING} w-3/5 text-[18px] leading-tight`} />
      <div className="-mt-2 flex items-center justify-between gap-2">
        <SkeletonLine className="w-40 min-w-0 text-[13px]" />
        <span className="flex min-h-11 shrink-0 items-center px-1">
          <SkeletonLine className="w-24 text-sm" />
        </span>
      </div>
      <div />
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-2 desk:grid-cols-1 desk:min-[80rem]:grid-cols-2">
        <Skeleton className="min-h-12 rounded-2xl" />
        <Skeleton className="min-h-12 rounded-2xl" />
      </div>
    </div>
  );
}
