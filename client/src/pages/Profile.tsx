import { useEffect, useRef, useState } from "react";
import { apiFetch, cachedGet } from "../lib/api";
import type { Json, ProfileResponse, StreakResponse } from "../../../server/src/contract/api";
import { localToday } from "../lib/dates";
import { saveCount } from "../lib/listCount";
import { useAuth } from "../auth/useAuth";
import StreakCard from "../components/profile/StreakCard";
import { tierFor } from "../components/today/tiers";
import ProfileHeader from "../components/profile/ProfileHeader";
import AllTimeStats from "../components/profile/AllTimeStats";
import AccountSettings from "../components/profile/AccountSettings";
import ProfileSkeleton from "../components/profile/ProfileSkeleton";
import InstallRow from "../components/profile/InstallRow";
import StudyTime from "../components/profile/StudyTime";
import StudyCalendar from "../components/insights/StudyCalendar";
import { ALERT, BTN_QUIET, FADE_IN, PAGE_TITLE } from "../components/ui/classes";

type Streak = Json<StreakResponse>["streak"];

// GET /me: the name plus all-time totals
type ProfileData = Json<ProfileResponse>["profile"];

function streakPath() {
  return `/progress/streak?today=${localToday()}`;
}

// desk: who you are on the left, the calendar on the right; `contents` keeps the phone stack unchanged.
// The left column takes 5 of 12 until 80rem so the streak cards keep room for their numbers
const LEFT_COLUMN = "contents desk:block desk:col-span-5 desk:row-span-2 desk:min-[80rem]:col-span-4";

/** Profile page at /profile: name, streaks, all-time totals, study calendar, study time and account settings. */
export default function Profile() {
  // both cached (a revisit): show them at once and refresh silently
  const cachedMe = cachedGet<Json<ProfileResponse>>("/me");
  const cachedStreak = cachedGet<Json<StreakResponse>>(streakPath());
  const cached = cachedMe && cachedStreak;
  const [profile, setProfile] = useState<ProfileData | null>(cached ? cachedMe.profile : null);
  const [streak, setStreak] = useState<Streak | null>(cached ? cachedStreak.streak : null);
  const email = useAuth().session?.user.email ?? "";
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the load ("Try again")
  const edits = useRef(0); // bumped by every save, so a refresh that started before one is dropped
  const [cachedAtStart] = useState(cached !== undefined);

  useEffect(() => {
    const seen = edits.current;
    async function load() {
      try {
        const [me, streakData] = await Promise.all([
          apiFetch<Json<ProfileResponse>>("/me"),
          apiFetch<Json<StreakResponse>>(streakPath()),
        ]);
        if (edits.current === seen) setProfile(me.profile);
        setStreak(streakData.streak);
        // the skeleton draws the squares row or the "first session" line from these
        saveCount("streak", streakData.streak.current);
        saveCount("longest-streak", streakData.streak.longest);
      } catch (error) {
        if (attempt === 0 && cachedAtStart) return; // a failed silent refresh keeps the cached profile
        setLoadError(
          error instanceof Error ? error.message : "Could not load your profile",
        );
      }
    }
    load();
  }, [attempt, cachedAtStart]);

  function retry() {
    setLoadError("");
    setAttempt(attempt + 1);
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:w-full desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:grid desk:grid-cols-12 desk:gap-x-6 desk:items-start">
      <title>Profile · StreakLy</title>
      <h1 className={`${PAGE_TITLE} desk:col-span-12`}>Profile</h1>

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

      {!(profile && streak) && !loadError && <ProfileSkeleton className={LEFT_COLUMN} />}

      {profile && streak && (
        <div className={LEFT_COLUMN}>
          <ProfileHeader
            name={profile.name}
            email={email}
            createdAt={profile.created_at}
            onRenamed={(name) => {
              edits.current += 1;
              setProfile((current) => current && { ...current, name });
            }}
          />

          {/* two equal columns that can shrink: 139px each on a 320px phone */}
          <div className={`mt-6 grid grid-cols-2 gap-2.5 ${FADE_IN}`}>
            <StreakCard
              label="Current streak"
              days={streak.current}
              squareClass="bg-ember"
              paused={streak.current === 0 && streak.longest > 0}
              tier={tierFor(streak.current)}
            />
            <StreakCard label="Longest streak" days={streak.longest} />
          </div>
          {streak.current === 0 && streak.longest === 0 && (
            <p className={`mt-2.5 text-[13px] font-medium text-ink-3 ${FADE_IN}`}>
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
      )}

      {/* outside the profile check: the calendar loads alongside it, with its own skeleton */}
      <div className="contents desk:block desk:col-span-7 desk:min-[80rem]:col-span-8">
        <StudyCalendar refreshKey={0} />
      </div>

      {/* outside the load check: you can always log out, even when the profile fails to load */}
      <div className="contents desk:block desk:col-span-7 desk:col-start-6 desk:min-[80rem]:col-span-8 desk:min-[80rem]:col-start-5">
        {/* only once loaded: an empty field must never overwrite a saved study time */}
        {profile && (
          <StudyTime
            // an older API leaves study_time out
            value={profile.study_time ?? null}
            onSaved={(study_time) => {
              edits.current += 1;
              setProfile((current) => current && { ...current, study_time });
            }}
          />
        )}
        <InstallRow />
        <AccountSettings email={email} />
      </div>
    </main>
  );
}
