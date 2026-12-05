import { pool } from "../config/db";

export type Streak = {
  current: number;
  longest: number;
  studied_today: boolean;
};

export type CalendarDay = {
  date: string;
  total_seconds: number;
};

export type TopicProgress = {
  topic_id: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  estimated_hours: number;
  actual_seconds: number;
};

// consecutive days minus their row number give the same date, so each run
// (island) groups together; a run ending yesterday is still alive today
export async function findStreak(
  userId: string,
  today: string,
): Promise<Streak> {
  const result = await pool.query<Streak>(
    `WITH days AS (
      SELECT DISTINCT local_date AS d
      FROM study_sessions
      WHERE user_id = $1 AND local_date <= $2::date
    ),
    runs AS (
      SELECT count(*)::int AS len, max(d) AS last_day
      FROM (SELECT d, d - (row_number() OVER (ORDER BY d))::int AS grp FROM days) numbered
      GROUP BY grp
    )
    SELECT
      coalesce(max(len) FILTER (WHERE last_day >= $2::date - 1), 0)::int AS current,
      coalesce(max(len), 0)::int AS longest,
      coalesce(bool_or(last_day = $2::date), false) AS studied_today
    FROM runs`,
    [userId, today],
  );

  return result.rows[0];
}

// findStreak's current rule for many users at once; users with no live run are absent (0)
export async function findCurrentStreaks(
  userIds: string[],
  today: string,
): Promise<Map<string, number>> {
  const result = await pool.query<{ user_id: string; current: number }>(
    `WITH days AS (
      SELECT DISTINCT user_id, local_date AS d
      FROM study_sessions
      WHERE user_id = ANY($1::uuid[]) AND local_date <= $2::date
    ),
    runs AS (
      SELECT user_id, count(*)::int AS len, max(d) AS last_day
      FROM (
        SELECT user_id, d, d - (row_number() OVER (PARTITION BY user_id ORDER BY d))::int AS grp
        FROM days
      ) numbered
      GROUP BY user_id, grp
    )
    SELECT user_id, max(len)::int AS current
    FROM runs
    WHERE last_day >= $2::date - 1
    GROUP BY user_id`,
    [userIds, today],
  );

  return new Map(result.rows.map((r) => [r.user_id, r.current]));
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
      coalesce(sum(ss.duration_seconds), 0)::int AS actual_seconds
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
