import { pool } from "../config/db";
import type { CalendarDay, Streak, TopicProgress } from "../contract/api";
import { computeStreak } from "../lib/streak";

export async function findStreak(
  userId: string,
  today: string,
): Promise<Streak> {
  const result = await pool.query<{ day: string }>(
    `SELECT local_date::text AS day
    FROM study_sessions
    WHERE user_id = $1 AND local_date <= $2::date
    GROUP BY local_date
    ORDER BY local_date`,
    [userId, today],
  );

  return computeStreak(result.rows.map((r) => r.day), today);
}

// findStreak's current number for many users in one query; users with no live streak are absent (0)
export async function findCurrentStreaks(
  userIds: string[],
  today: string,
): Promise<Map<string, number>> {
  const result = await pool.query<{ user_id: string; day: string }>(
    `SELECT user_id, local_date::text AS day
    FROM study_sessions
    WHERE user_id = ANY($1::uuid[]) AND local_date <= $2::date
    GROUP BY user_id, local_date
    ORDER BY user_id, local_date`,
    [userIds, today],
  );

  const daysByUser = new Map<string, string[]>();
  for (const { user_id, day } of result.rows) {
    const days = daysByUser.get(user_id);
    if (days) days.push(day);
    else daysByUser.set(user_id, [day]);
  }

  const streaks = new Map<string, number>();
  for (const [userId, days] of daysByUser) {
    const { current } = computeStreak(days, today);
    if (current > 0) streaks.set(userId, current);
  }
  return streaks;
}

export async function findCalendarDays(
  userId: string,
  from: string,
  to: string,
): Promise<CalendarDay[]> {
  const result = await pool.query<CalendarDay>(
    `SELECT local_date::text AS date, sum(duration_seconds)::int AS total_seconds
    FROM study_sessions
    WHERE user_id = $1 AND local_date BETWEEN $2::date AND $3::date
    GROUP BY local_date
    ORDER BY local_date`,
    [userId, from, to],
  );

  return result.rows;
}

export async function findTopicProgress(
  userId: string,
): Promise<TopicProgress[]> {
  // the session filter sits in the LEFT JOIN, not WHERE, so unstudied topics still come back with 0
  const result = await pool.query<TopicProgress>(
    `SELECT t.id AS topic_id, t.name AS topic_name, s.id AS subject_id, s.name AS subject_name,
      t.estimated_hours::float AS estimated_hours,
      coalesce(sum(ss.duration_seconds), 0)::int AS actual_seconds,
      s.units::float AS units,
      s.exam_date::text AS exam_date,
      max(ss.local_date)::text AS last_studied,
      t.study_url,
      -- a session started since the note was written means it has been read
      CASE WHEN max(ss.started_at) > t.next_note_at THEN NULL ELSE t.next_note END AS next_note,
      CASE WHEN max(ss.started_at) > t.next_note_at THEN NULL ELSE t.next_note_at END AS next_note_at
    FROM topics t
    JOIN subjects s ON s.id = t.subject_id
    LEFT JOIN study_sessions ss ON ss.topic_id = t.id AND ss.user_id = $1
    WHERE s.user_id = $1 AND NOT t.is_archived AND NOT s.is_archived
    GROUP BY t.id, s.id
    ORDER BY s.name, t.name`,
    [userId],
  );

  return result.rows;
}
