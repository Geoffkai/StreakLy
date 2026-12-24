// Every rule of the extension, with no browser API in it, so node can test it.

// the first one is what "Back to studying" opens when no StreakLy tab is there
export const STREAKLY_ORIGINS = ["https://streakly-ashen-two.vercel.app", "http://localhost:5173"];

const MINUTE = 60_000;
const FOCUS_MS = 25 * MINUTE; // same as the app's Pomodoro
const LEFT_RUNNING_MS = 4 * 60 * MINUTE; // past this the app asks if the stopwatch was forgotten
const MAX_GAP_MS = 10_000; // pages check in every 5 seconds; a longer gap is time spent elsewhere
export const MORE_MS = 5 * MINUTE;

/** "https://www.YouTube.com/watch" -> "youtube.com"; null when it isn't a site, or is StreakLy's own. */
export function siteFrom(typed) {
  const text = typed.trim();
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const site = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
  // the last part has a letter, so an IP address doesn't pass
  if (!/^([a-z\d-]+\.)+[a-z\d-]*[a-z][a-z\d-]*$/.test(site)) return null;
  return STREAKLY_ORIGINS.some((origin) => covers(site, new URL(origin).hostname)) ? null : site;
}

/** The match pattern for a site and everything under it. */
export function patternFor(site) {
  return `*://*.${site}/*`;
}

function covers(site, hostname) {
  return hostname === site || hostname.endsWith(`.${site}`);
}

/** The listed site this address belongs to, or null. */
export function siteOf(url, sites) {
  let hostname;
  try {
    hostname = new URL(url).hostname;
  } catch {
    return null;
  }
  return sites.find((site) => covers(site, hostname)) ?? null;
}

// YYYY-MM-DD in the student's own time zone
export function dayOf(ms) {
  return new Date(ms).toLocaleDateString("en-CA");
}

function parse(raw) {
  try {
    return typeof raw === "string" ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** What the app keeps in localStorage, cut down to what is needed here; null when nothing is running. */
export function readSession(timerRaw, pomodoroRaw) {
  const timer = parse(timerRaw);
  const pomodoro = parse(pomodoroRaw);
  const running = timer ?? pomodoro;
  const start = timer ? Date.parse(timer.startedAt) : pomodoro?.phase === "focus" ? pomodoro.phaseStart : NaN;
  if (!Number.isFinite(start) || !["string", "number"].includes(typeof running.topicId)) return null;
  return {
    kind: timer ? "timer" : "pomodoro",
    start,
    topicId: String(running.topicId).slice(0, 64),
    topic: typeof running.topicName === "string" ? running.topicName.slice(0, 200) : "",
  };
}

/** The session being studied right now, the newest of every StreakLy address; a Pomodoro break counts as none. */
export function studying(sessions, now) {
  const running = Object.values(sessions).filter(
    // a minute early is a clock being corrected; more is not a real start
    (s) => s && s.start <= now + MINUTE && now < s.start + (s.kind === "timer" ? LEFT_RUNNING_MS : FOCUS_MS),
  );
  return running.sort((a, b) => b.start - a.start)[0] ?? null;
}

// what "This is for studying" lasts for. Pomodoro blocks on one topic share it, or it would be asked every 25 minutes
function sessionKey(session) {
  return session.kind === "timer" ? `timer ${session.start}` : `pomodoro ${session.topicId} ${dayOf(session.start)}`;
}

/** Lets a site through for this session. Kept per session, so going back to an earlier topic doesn't ask again. */
export function allow(allowed, session, site, now) {
  const key = sessionKey(session);
  const day = dayOf(now);
  const today = Object.entries(allowed).filter(([, entry]) => entry.day === day);
  const sites = allowed[key]?.sites ?? [];
  return { ...Object.fromEntries(today), [key]: { day, sites: sites.includes(site) ? sites : [...sites, site] } };
}

/** Whole minutes in a day, or null for no limit. */
export function validLimit(minutes) {
  return minutes === null || (Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440);
}

/** Today's time on listed sites. Yesterday's starts over. */
export function usageOn(usage, now) {
  const day = dayOf(now);
  return usage?.day === day ? usage : { day, ms: 0, extraMs: 0, at: 0 };
}

/** Adds the time since the last check-in. One shared clock, so two windows side by side don't count twice. */
export function countTime(usage, now) {
  const today = usageOn(usage, now);
  const gap = now - today.at;
  return { ...today, ms: today.ms + (gap > 0 && gap <= MAX_GAP_MS ? gap : 0), at: now };
}

/** Why a listed site is paused: "studying", "limit" or null. */
export function pauseFor({ sessions, allowed, limit, usage }, site, now) {
  const session = studying(sessions, now);
  if (session) return allowed[sessionKey(session)]?.sites.includes(site) ? null : "studying";
  if (limit === null) return null;
  const today = usageOn(usage, now);
  return today.ms >= limit * MINUTE + today.extraMs ? "limit" : null;
}

/** "5 more minutes" from now, however far past the limit. */
export function giveMore(usage, limit, now) {
  const today = usageOn(usage, now);
  return { ...today, extraMs: Math.max(0, today.ms - limit * MINUTE) + MORE_MS };
}
