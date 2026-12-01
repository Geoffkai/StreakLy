import { useSyncExternalStore } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  BookOpenIcon,
  ChartBarIcon,
  HouseIcon,
  UserIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { isSessionRunning, subscribeSession } from "../today/shared";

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

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <Outlet />
      <div className="fixed inset-x-0 bottom-0 z-10">
        {sessionRunning && (
          <div className="mx-auto max-w-xl px-4 pb-2">
            <button
              type="button"
              onClick={() => navigate("/today", { state: { openTimer: true } })}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-sheet px-3.5 text-sm font-bold text-ink shadow-sm transition hover:border-ink-2"
            >
              <span aria-hidden className="size-2.5 shrink-0 rounded-[25%] bg-ember" />
              Session running · Open timer
            </button>
          </div>
        )}
        <nav
          aria-label="Main"
          className="border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-5">
            {TABS.map(({ to, label, Icon }) => (
              <li key={to}>
                {/* the active tab is a lit square, like a counted day (Ember Evolved .tab.on) */}
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11.5px] font-[650] transition ${
                      isActive
                        ? "text-ember-ink before:absolute before:-top-px before:size-[7px] before:rounded-[2px] before:bg-ember"
                        : "text-ink-3 hover:text-ink"
                    }`
                  }
                >
                  <Icon aria-hidden className="size-[23px]" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
