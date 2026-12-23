import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import {
  BookOpenIcon,
  ChartBarIcon,
  HouseIcon,
  SpeakerSlashIcon,
  UserIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { isSessionRunning, subscribeSession } from "../today/shared";
import { getSnapshot, setAmbientOn, subscribe } from "../../lib/sound/engine";
import { usePomodoroChimes } from "../../lib/sound/usePomodoroChimes";
import { useSessionTitle } from "../../lib/useSessionTitle";
import { apiFetch } from "../../lib/api";
import type { Json, SubjectsResponse } from "../../../../server/src/contract/api";
import MiniTimer from "./MiniTimer";
import { setSubjectOrder } from "../ui/subjectColor";
import { useAppLoading } from "../../lib/loaderGate";
import { useThemeColor } from "../../lib/useThemeColor";

const TABS = [
  { to: "/today", label: "Today", Icon: HouseIcon },
  { to: "/subjects", label: "Subjects", Icon: BookOpenIcon },
  { to: "/insights", label: "Insights", Icon: ChartBarIcon },
  { to: "/socials", label: "Socials", Icon: UsersIcon },
  { to: "/profile", label: "Profile", Icon: UserIcon },
];

// shared frame for every logged-in page: the page renders in <Outlet />, the tab bar stays put
export default function AppLayout() {
  const navigate = useNavigate();
  // a stopwatch or pomodoro in localStorage keeps counting on every tab, so say so above the tabs
  const sessionRunning = useSyncExternalStore(subscribeSession, isSessionRunning);
  // before the chimes: one that is due on arrival needs the title ready
  useSessionTitle();
  // pomodoro bells ring from here so they sound on every page; focus sounds can be stopped from the bars below
  usePomodoroChimes();
  // selectors, so a slider tick (which only changes prefs) doesn't re-render the layout
  const ambientOn = useSyncExternalStore(subscribe, () => getSnapshot().ambientOn);
  const onBreak = useSyncExternalStore(subscribe, () => getSnapshot().onBreak);
  // the stop button unmounts when pressed, so keyboard focus moves to the bar's main button first
  const deskRunning = useRef<HTMLButtonElement>(null);
  const mobileRunning = useRef<HTMLButtonElement>(null);
  // subject colours go by list position, so learn the order before any page draws a dot
  const [colorsReady, setColorsReady] = useState(false);
  // app paper (--color-paper inside .app-theme); the landing keeps the grey set in index.html
  useThemeColor("#f7f2ea");

  useEffect(() => {
    async function loadSubjectOrder() {
      try {
        const data = await apiFetch<Json<SubjectsResponse>>("/subjects");
        // the API sends newest first; reversed, a new subject never shifts the older colours
        setSubjectOrder(data.subjects.map((s) => s.id).reverse());
      } catch {
        // pages show their own load errors; dots just fall back to first-seen order
      } finally {
        setColorsReady(true);
      }
    }
    loadSubjectOrder();
  }, []);

  // the wait for subject colours is part of opening the app: the app loader covers it (App.tsx)
  useAppLoading(!colorsReady);
  // plain app paper until then, so the tab bar doesn't flash before the loader covers it
  if (!colorsReady) return <div className="app-theme min-h-dvh bg-paper" />;

  return (
    // app-theme swaps in the Ember Paper colours for every logged-in screen (index.css)
    <div className="app-theme min-h-dvh bg-paper text-ink desk:grid desk:grid-cols-[15rem_minmax(0,1fr)] desk:bg-frame">
      {/* desk sidebar comes first in the DOM so Tab reaches it before the page; the page lands in column 2.
          The active link gets a bar as well as the tint, so the current page is not marked by colour alone */}
      <header className="hidden desk:flex sticky top-0 h-dvh self-start flex-col px-4 py-6">
        <Link to="/today" aria-label="streakly, Today" className="flex w-fit items-center gap-2.5 px-3">
          {/* white empty squares: the usual light grey ones vanish into the sand frame */}
          <img src="/logo-sidebar.svg" alt="" className="size-8" />
          <span className="font-display text-[26px] leading-none font-extrabold tracking-[-0.035em]">
            streakly
          </span>
        </Link>
        <nav aria-label="Main" className="mt-8">
          <ul className="flex flex-col gap-1">
            {TABS.map(({ to, label, Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className="relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-[650] text-ink-2 transition-colors hover:bg-sheet hover:text-ink aria-[current=page]:bg-ember-wash aria-[current=page]:text-ember-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-[3px] aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-ember-ink"
                >
                  <Icon aria-hidden className="size-[22px] shrink-0" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {sessionRunning && (
          <div className="mt-auto flex items-stretch gap-2">
            <button
              ref={deskRunning}
              type="button"
              onClick={() => navigate("/today", { state: { openTimer: true } })}
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-night px-4 py-3 text-left text-moon transition hover:bg-night-2"
            >
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-[25%] bg-ember-night motion-reduce:animate-none" />
              <span className="flex flex-col">
                <span className="text-sm font-bold">{onBreak ? "Break time" : "Session running"}</span>
                <span className="text-[13px] text-dusk">Open timer</span>
              </span>
            </button>
            {ambientOn && (
              <button
                type="button"
                aria-label="Stop focus sounds"
                onClick={() => {
                  setAmbientOn(false);
                  deskRunning.current?.focus();
                }}
                className="grid min-h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-night text-moon transition hover:bg-night-2"
              >
                <SpeakerSlashIcon aria-hidden className="size-5" />
              </button>
            )}
          </div>
        )}
      </header>
      {/* phones: no box at all. Laptops: the page is a raised canvas on the sand frame, lit from its top corner,
          with a warm-tinted shadow. No overflow clip, so sticky rails inside still stick */}
      <div className="contents desk:my-2 desk:mr-2 desk:block desk:min-h-[calc(100dvh-1rem)] desk:rounded-[24px] desk:border desk:border-line desk:bg-paper desk:canvas-wash desk:shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_1px_2px_rgb(120_72_32/0.06),0_16px_40px_-20px_rgb(120_72_32/0.28)]">
        <Outlet />
      </div>
      <MiniTimer />
      {/* room for the running-session bar, so it never covers the end of a page */}
      {sessionRunning && <div aria-hidden className="h-16 desk:hidden" />}
      <div className="fixed inset-x-0 bottom-0 z-10 desk:hidden">
        {sessionRunning && (
          <div className="mx-auto flex max-w-xl gap-2 px-4 pb-2">
            <button
              ref={mobileRunning}
              type="button"
              onClick={() => navigate("/today", { state: { openTimer: true } })}
              className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-2xl bg-night px-4 text-sm font-bold text-moon shadow-lg transition hover:bg-night-2"
            >
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-[25%] bg-ember-night motion-reduce:animate-none" />
              {/* on the narrowest phones the stop-sounds button leaves room for one line only */}
              <span>
                {onBreak ? "Break time" : "Session running"}<span className="max-[359px]:sr-only"> · Open timer</span>
              </span>
            </button>
            {ambientOn && (
              <button
                type="button"
                aria-label="Stop focus sounds"
                onClick={() => {
                  setAmbientOn(false);
                  mobileRunning.current?.focus();
                }}
                className="grid min-h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-2xl bg-night text-moon shadow-lg transition hover:bg-night-2"
              >
                <SpeakerSlashIcon aria-hidden className="size-5" />
              </button>
            )}
          </div>
        )}
        <nav
          aria-label="Main"
          className="border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)] lg:mx-auto lg:mb-4 lg:max-w-xl lg:rounded-2xl lg:border lg:pb-0"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-5">
            {TABS.map(({ to, label, Icon }) => (
              <li key={to} className="min-w-0">
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `group flex min-h-15 flex-col items-center justify-center gap-0.5 text-[11px] font-[650] transition ${
                      isActive ? "text-ember-ink" : "text-ink-3 hover:text-ink"
                    }`
                  }
                >
                  {/* the active tab sits in an ember-wash pill (Brand & UI tab bar) */}
                  <span className="grid h-7 w-12 place-items-center rounded-full transition group-aria-[current=page]:bg-ember-wash">
                    <Icon aria-hidden className="size-[22px]" />
                  </span>
                  <span className="max-w-full truncate px-0.5">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
