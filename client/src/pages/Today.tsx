import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { CheckCircleIcon, PlayIcon, PlusIcon, TimerIcon } from "@phosphor-icons/react";
import { apiFetch } from "../lib/api";
import { formatDuration, localToday } from "../lib/dates";
import { ALERT, BTN_PRIMARY, BTN_QUIET, HEADING, PAGE_TITLE, SHEET } from "../components/ui/classes";
import { subjectDot } from "../components/ui/subjectColor";
import EmptyState from "../components/ui/EmptyState";
import StreakBadge from "../components/today/StreakBadge";
import WeekStrip from "../components/today/WeekStrip";
import PlanList from "../components/today/PlanList";
import TopicSelect from "../components/today/TopicSelect";
import ManualEntry from "../components/today/ManualEntry";
import FocusView, { type FocusMode } from "../components/today/FocusView";
import ProofStep from "../components/today/ProofStep";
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

export default function Today() {
  const today = localToday();
  const location = useLocation();
  const openTimerAsked = (location.state as { openTimer?: boolean } | null)?.openTimer === true;
  const [streak, setStreak] = useState<Streak>({ current: 0, longest: 0, studied_today: false });
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [todaySessions, setTodaySessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState("");
  const [chosenTopicId, setChosenTopicId] = useState("");
  const [changing, setChanging] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [savedSession, setSavedSession] = useState<Session | null>(null); // offered a proof photo
  // a stopwatch or pomodoro left running (refresh, other tab) comes back with the page
  const [focus, setFocus] = useState<{ topicId: string; mode: FocusMode } | null>(() => {
    const timer = readRunningTimer();
    if (timer) return { topicId: timer.topicId, mode: "timer" };
    const pomodoro = readPomodoro();
    return pomodoro ? { topicId: pomodoro.topicId, mode: "pomodoro" } : null;
  });
  // it stays minimised (the running-session bar opens it) unless the bar asked, or it ran overnight
  const [minimised, setMinimised] = useState(() => {
    const timer = readRunningTimer();
    return !openTimerAsked && !(timer && isOvernight(timer.startedAt));
  });
  const [focusNotice, setFocusNotice] = useState("");
  const [seenLocationKey, setSeenLocationKey] = useState(location.key);
  const startRef = useRef<HTMLButtonElement>(null);
  const manualButtonRef = useRef<HTMLButtonElement>(null);

  // the running-session bar was tapped while already on Today: open the timer
  if (location.key !== seenLocationKey) {
    setSeenLocationKey(location.key);
    if (openTimerAsked) setMinimised(false);
  }

  useEffect(() => {
    async function load() {
      try {
        const [streakData, calendarData, planData, topicData, sessionData] = await Promise.all([
          apiFetch(`/progress/streak?today=${today}`),
          apiFetch(`/progress/calendar?from=${addDays(today, -6)}&to=${today}`),
          apiFetch(`/plans/${today}`),
          apiFetch("/progress/topics"),
          apiFetch(`/sessions?from=${today}&to=${today}`),
        ]);
        setStreak(streakData.streak);
        setDays(calendarData.days);
        setPlan(planData.plan.items);
        setTopics(topicData.topics);
        setTodaySessions(sessionData.sessions);
      } catch (error) {
        setError(error instanceof Error ? error.message : "Could not load today");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [today, reloadKey]);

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

  // next up: the first plan item not done yet; once the plan is done, the first topic outside it
  const nextPlanned = plan.find((i) => !isDone(studiedToday(i.topic_id), i.estimated_hours * 3600));
  const planDone = plan.length > 0 && !nextPlanned;
  const unplanned = topics.find((t) => !plan.some((i) => i.topic_id === t.topic_id));
  const suggestedId = planDone ? unplanned?.topic_id : nextPlanned?.topic_id;
  const nextTopicId = chosenTopicId || suggestedId || topics[0]?.topic_id || "";
  const nextTopic = topics.find((t) => t.topic_id === nextTopicId);
  const showPlanDone = planDone && !chosenTopicId && !unplanned;
  const paused = streak.current === 0 && streak.longest > 0;

  async function saveSession(body: NewSession) {
    const data = await apiFetch("/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const session: Session = data.session;
    if (session.local_date === today) setTodaySessions((prev) => [...prev, session]);
    const name = topics.find((t) => t.topic_id === session.topic_id)?.topic_name ?? "your topic";
    const logged = `Logged: ${formatDuration(session.duration_seconds)} on ${name}.${session.local_date === today ? " Today counts." : ""}`;
    setToast(logged);
    setSavedSession(session);
    // the streak and week strip are worked out by the server, so ask again
    try {
      const [streakData, calendarData] = await Promise.all([
        apiFetch(`/progress/streak?today=${today}`),
        apiFetch(`/progress/calendar?from=${addDays(today, -6)}&to=${today}`),
      ]);
      setStreak(streakData.streak);
      setDays(calendarData.days);
    } catch {
      // the session is saved; only the streak display is behind
      setToast(`${logged} Your streak updates when you reload.`);
    }
  }

  async function addPlanItem(topicId: string) {
    const data = await apiFetch(`/plans/${today}/items`, {
      method: "POST",
      body: JSON.stringify({ topic_id: topicId }),
    });
    setPlan([...plan, data.item]);
  }

  async function removePlanItem(topicId: string) {
    await apiFetch(`/plans/${today}/items/${topicId}`, { method: "DELETE" });
    setPlan(plan.filter((i) => i.topic_id !== topicId));
  }

  // one tap from Today starts the clock; only one session runs at a time
  function startTimer(topicId: string) {
    if (focus) {
      if (topicId !== focus.topicId) {
        const running = topics.find((t) => t.topic_id === focus.topicId)?.topic_name ?? "the running session";
        setFocusNotice(`Stop or discard ${running} first.`);
      }
      setMinimised(false);
      return;
    }
    saveRunningTimer({ topicId, startedAt: new Date().toISOString() });
    setToast("");
    setSavedSession(null); // the proof step belongs to the last session, not the new one
    setFocusNotice("");
    setFocus({ topicId, mode: "timer" });
    setMinimised(false);
  }

  function openPomodoro() {
    if (!focus) {
      setToast("");
      setSavedSession(null);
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
        {!loading && !error && <StreakBadge streak={streak} />}
      </header>

      {/* always mounted, so screen readers hear "Logged…" and "Break over" even when the timer is minimised */}
      <div role="status">
        {toast && (
          <p className="mb-4 flex items-center gap-2 rounded-xl border border-line bg-sheet px-3.5 py-3 text-sm font-semibold">
            <CheckCircleIcon aria-hidden className="size-5 shrink-0 text-sage" />
            <span className="min-w-0 break-words">{toast}</span>
          </p>
        )}
      </div>

      {savedSession && (
        <ProofStep
          key={savedSession.id}
          sessionId={savedSession.id}
          topicName={topics.find((t) => t.topic_id === savedSession.topic_id)?.topic_name ?? "your topic"}
          onClose={() => {
            setSavedSession(null);
            startRef.current?.focus(); // the step took focus with it
          }}
        />
      )}

      {loading ? (
        <p className="text-[15px] font-medium text-ink-2">Loading…</p>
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
            <WeekStrip today={today} days={days} streak={streak} />
          </div>

          {topics.length === 0 ? (
            <div className="mt-7 desk:col-span-5 desk:col-start-8 desk:row-start-1 desk:mt-0">
              <EmptyState
                title="No topics yet"
                action={
                  <Link to="/subjects" className={BTN_PRIMARY}>
                    Go to Subjects
                  </Link>
                }
              >
                Add a subject and its topics first, then plan and time your study here.
              </EmptyState>
            </div>
          ) : (
            <>
              {/* right column on desk; it comes before the plan in the DOM so Tab reaches Start session first */}
              <div className="contents desk:col-span-5 desk:col-start-8 desk:row-span-2 desk:row-start-1 desk:block">
                {/* the next action leads, right under the week (Ember Evolved .next card); the plan follows */}
                <section aria-labelledby="next-heading" className={`mt-4 flex flex-col gap-3 p-4 ${SHEET} desk:mt-0`}>
                  {paused ? (
                    <>
                      <h2 id="next-heading" className={`${HEADING} text-[18px] leading-tight`}>
                        Streak paused
                      </h2>
                      <p className="-mt-1 text-[15px] text-ink-2">
                        Your past days still count, and they stay lit on your calendar. One session
                        today, even 20 minutes, starts a new streak.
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
                    onSave={saveSession}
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
              <div className="contents desk:col-span-7 desk:row-start-2 desk:block desk:*:mt-0">
                <PlanList
                  items={plan}
                  topics={topics}
                  studiedToday={studiedToday}
                  onAdd={addPlanItem}
                  onRemove={removePlanItem}
                  onStart={startTimer}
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
              onNotice={setToast}
              onMinimise={minimiseFocus}
              onClose={closeFocus}
            />
          )}
        </div>
      )}
    </main>
  );
}
