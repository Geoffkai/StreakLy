import type { ReactNode } from "react";
import { Link } from "react-router";
import { LockSimpleIcon } from "@phosphor-icons/react";

type AuthShellProps = { title: string; children: ReactNode };

/**
 * Shared layout for the auth pages: logo, tagline, title, and privacy note.
 * On desk the brand moves into its own left panel.
 *
 * @example
 * <AuthShell title="Log in"><form>...</form></AuthShell>
 */
export default function AuthShell({ title, children }: AuthShellProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center bg-paper px-4 pt-10 pb-6 text-ink desk:grid desk:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] desk:p-0">
      {/* desk only: the brand gets its own panel; the stacked copies below are hidden there, so one home link is exposed at a time */}
      {/* plain Paper: a grey grid wallpaper swallowed the logo's grey squares */}
      <div className="hidden min-h-dvh flex-col self-stretch border-r border-line px-16 py-14 desk:flex">
        <div className="my-auto">
          <Link
            to="/"
            aria-label="streakly home"
            className="flex w-fit items-center gap-5"
          >
            <img src="/logo.svg" alt="" className="size-18" />
            <span className="font-display text-[72px] leading-none font-extrabold tracking-[-0.035em]">
              streakly
            </span>
          </Link>
          <p className="mt-5 text-xl font-[550] text-ink-2">
            Study. Track. Stay consistent.
          </p>
          {/* the product in one line, as on the landing page: six studied days, each counted the same, and today still open */}
          <div aria-hidden className="mt-14 flex gap-3">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="size-12 rounded-[24%] bg-ember" />
            ))}
            <span className="size-12 rounded-[24%] border-2 border-dashed border-ink-3" />
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-sm font-[550] text-ink-2">
          <LockSimpleIcon aria-hidden className="size-4 shrink-0" />
          Friends-only sharing. No public leaderboards.
        </p>
      </div>

      <div className="my-auto w-full max-w-sm desk:mx-auto desk:py-12">
        <Link
          to="/"
          aria-label="streakly home"
          className="mx-auto flex w-fit flex-col items-center gap-3.5 desk:hidden"
        >
          <img src="/logo.svg" alt="" className="size-16" />
          <span className="font-display text-[40px] leading-none font-extrabold tracking-[-0.035em]">
            streakly
          </span>
        </Link>
        <p className="mt-3.5 mb-10 text-center font-[550] text-ink-2 desk:hidden">
          Study. Track. Stay consistent.
        </p>
        {/* desk: stays centred, because Forgot and Reset put a centred line right under it */}
        <h1 className="mb-5 text-center font-display text-2xl font-bold desk:text-[28px]">
          {title}
        </h1>
        {children}
      </div>
      <p className="mt-10 flex items-center gap-1.5 text-[13px] font-[550] text-ink-2 desk:hidden">
        <LockSimpleIcon aria-hidden className="size-4 shrink-0" />
        Friends-only sharing. No public leaderboards.
      </p>
    </main>
  );
}
