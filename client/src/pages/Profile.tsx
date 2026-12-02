import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { localToday } from "../lib/dates";
import { supabase } from "../lib/supabase";
import StreakCard from "../components/profile/StreakCard";
import ProfileHeader from "../components/profile/ProfileHeader";
import AllTimeStats from "../components/profile/AllTimeStats";
import AccountSettings from "../components/profile/AccountSettings";
import StudyCalendar from "../components/insights/StudyCalendar";
import { ALERT, BTN_QUIET, PAGE_TITLE } from "../components/ui/classes";

type Streak = { current: number; longest: number; studied_today: boolean };

// GET /me: the name plus all-time totals
type ProfileData = {
  name: string;
  created_at: string;
  total_seconds: number;
  session_count: number;
  subject_count: number;
  friend_count: number;
};

export default function Profile() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [email, setEmail] = useState("");
  const [streak, setStreak] = useState<Streak | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")

  useEffect(() => {
    async function load() {
      try {
        const [me, streakData, session] = await Promise.all([
          apiFetch("/me"),
          apiFetch(`/progress/streak?today=${localToday()}`),
          supabase.auth.getSession(),
        ]);
        setProfile(me.profile);
        setStreak(streakData.streak);
        setEmail(session.data.session?.user.email ?? "");
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load your profile",
        );
      }
    }
    load();
  }, [attempt]);

  function retry() {
    setLoadError("");
    setAttempt(attempt + 1);
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:grid desk:grid-cols-12 desk:gap-x-6 desk:items-start">
      <title>Profile · StreakLy</title>
      <h1 className={`${PAGE_TITLE} desk:col-span-12`}>Profile</h1>

      {!streak && !loadError && (
        <p className="mt-5 text-[15px] font-medium text-ink-2 desk:col-span-12">Loading…</p>
      )}

      {loadError && (
        <div className="mt-4 desk:col-span-12">
          <p role="alert" className={ALERT}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={`mt-3 ${BTN_QUIET}`}>
            Try again
          </button>
        </div>
      )}

      {profile && streak && (
        <>
          {/* desk: who you are on the left, the calendar on the right; `contents` keeps the phone stack unchanged.
              The left column takes 5 of 12 until 80rem so the streak cards keep room for their numbers */}
          <div className="contents desk:block desk:col-span-5 desk:row-span-2 desk:min-[80rem]:col-span-4">
            <ProfileHeader
              name={profile.name}
              email={email}
              createdAt={profile.created_at}
              onRenamed={(name) => setProfile({ ...profile, name })}
            />

            {/* two equal columns that can shrink: 139px each on a 320px phone */}
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <StreakCard
                label="Current streak"
                days={streak.current}
                squareClass="bg-ember"
                paused={streak.current === 0 && streak.longest > 0}
              />
              <StreakCard label="Longest streak" days={streak.longest} />
            </div>
            {streak.current === 0 && streak.longest === 0 && (
              <p className="mt-2.5 text-[13px] font-medium text-ink-3">
                Your first session starts it.
              </p>
            )}

            <AllTimeStats
              totalSeconds={profile.total_seconds}
              sessions={profile.session_count}
              subjects={profile.subject_count}
              friends={profile.friend_count}
            />
          </div>

          <div className="contents desk:block desk:col-span-7 desk:min-[80rem]:col-span-8">
            <StudyCalendar refreshKey={0} />
          </div>
        </>
      )}

      {/* outside the load check: you can always log out, even when the profile fails to load */}
      <div className="contents desk:block desk:col-span-7 desk:col-start-6 desk:min-[80rem]:col-span-8 desk:min-[80rem]:col-start-5">
        <AccountSettings email={email} />
      </div>
    </main>
  );
}
