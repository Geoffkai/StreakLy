import type { Streak } from "../contract/api";

const DAY_MS = 24 * 60 * 60 * 1000;
const SPARE_EVERY = 7; // days from one spare day to the next

/**
 * Works out a streak in which single missed days, at least 7 days apart, are carried over.
 * Missed days add nothing to the count.
 *
 * @param days  - Distinct study days, YYYY-MM-DD, oldest first. Days after `today` are ignored.
 * @param today - The user's current day, YYYY-MM-DD.
 */
export function computeStreak(days: string[], today: string): Streak {
  const todayNumber = Date.parse(today) / DAY_MS;
  let last = -Infinity; // the latest study day so far
  let count = 0; // study days in the stretch that reaches `last`
  let sinceMiss = 0; // those after its latest missed day
  let missed: number[] = [];
  let longest = 0;

  function carry(day: number) {
    // too soon after the previous missed day: the stretch now starts just after that one
    if (missed.length > 0 && day - missed[missed.length - 1] < SPARE_EVERY) {
      count = sinceMiss;
      missed = [];
    }
    missed.push(day);
    sinceMiss = 0;
  }

  function restart() {
    count = 0;
    sinceMiss = 0;
    missed = [];
  }

  for (const date of days) {
    const day = Date.parse(date) / DAY_MS;
    if (day > todayNumber) break;

    if (day - last === 2) carry(day - 1);
    else if (day - last > 2) restart();

    count++;
    sinceMiss++;
    last = day;
    longest = Math.max(longest, count);
  }

  // yesterday can still be the spare day while today is open
  if (todayNumber - last === 2) carry(todayNumber - 1);
  else if (todayNumber - last > 2) restart();

  return {
    current: count,
    longest,
    studied_today: last === todayNumber,
    spare_days: missed.map((day) => new Date(day * DAY_MS).toISOString().slice(0, 10)),
  };
}
