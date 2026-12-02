import { useEffect, useState, useSyncExternalStore } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  BookOpenIcon,
  ChartBarIcon,
  HouseIcon,
  UserIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { isSessionRunning, subscribeSession } from "../today/shared";
import { apiFetch } from "../../lib/api";
import { setSubjectOrder } from "../ui/subjectColor";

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
  // subject colours go by list position, so learn the order before any page draws a dot
  const [colorsReady, setColorsReady] = useState(false);

  useEffect(() => {
    async function loadSubjectOrder() {
      try {
        const data = await apiFetch("/subjects");
        // the API sends newest first; reversed, a new subject never shifts the older colours
        setSubjectOrder(data.subjects.map((s: { id: string }) => s.id).reverse());
      } catch {
        // pages show their own load errors; dots just fall back to first-seen order
      } finally {
        setColorsReady(true);
      }
    }
    loadSubjectOrder();
  }, []);

  return (
    // app-theme swaps in the Ember Paper colours for every logged-in screen (index.css)
    <div className="app-theme min-h-dvh bg-paper text-ink">
      {colorsReady && <Outlet />}
      {/* room for the running-session bar, so it never covers the end of a page */}
      {sessionRunning && <div aria-hidden className="h-16" />}
      <div className="fixed inset-x-0 bottom-0 z-10">
        {sessionRunning && (
          <div className="mx-auto max-w-xl px-4 pb-2">
            <button
              type="button"
              onClick={() => navigate("/today", { state: { openTimer: true } })}
              className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-2xl bg-night px-4 text-sm font-bold text-moon shadow-lg transition hover:bg-night-2"
            >
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-[25%] bg-ember-night motion-reduce:animate-none" />
              Session running · Open timer
            </button>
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
