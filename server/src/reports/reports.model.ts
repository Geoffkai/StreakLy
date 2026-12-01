import { pool } from "../config/db";

export type SubjectTotal = {
  subject_id: string;
  subject_name: string;
  total_seconds: number;
};

export type WeeklyReport = {
  from: string;
  to: string;
  total_seconds: number;
  days_studied: number;
  session_count: number;
  subjects: SubjectTotal[];
};

export async function findWeeklyReport(
  userId: string,
  from: string,
): Promise<WeeklyReport> {
  const totals = await pool.query<Omit<WeeklyReport, "subjects">>(
    `SELECT $2::date::text AS "from", ($2::date + 6)::text AS "to",
      coalesce(sum(duration_seconds), 0)::int AS total_seconds,
      count(DISTINCT local_date)::int AS days_studied,
      count(*)::int AS session_count
    FROM study_sessions
    WHERE user_id = $1 AND local_date BETWEEN $2::date AND $2::date + 6`,
    [userId, from],
  );

  // LEFT JOINs keep 0-second subjects so neglected ones still show;
  // archived subjects appear only if they were studied this week
  const subjects = await pool.query<SubjectTotal>(
    `SELECT s.id AS subject_id, s.name AS subject_name,
      coalesce(sum(ss.duration_seconds), 0)::int AS total_seconds
    FROM subjects s
    LEFT JOIN topics t ON t.subject_id = s.id
    LEFT JOIN study_sessions ss ON ss.topic_id = t.id AND ss.user_id = $1
      AND ss.local_date BETWEEN $2::date AND $2::date + 6
    WHERE s.user_id = $1
    GROUP BY s.id
    HAVING NOT s.is_archived OR sum(ss.duration_seconds) > 0
    ORDER BY total_seconds DESC, s.name`,
    [userId, from],
  );

  return { ...totals.rows[0], subjects: subjects.rows };
}

export type TrendTopic = {
  topic_id: string;
  topic_name: string;
  created_at: Date;
  is_archived: boolean;
  estimated_seconds: number;
  actual_seconds: number;
};

export type TrendSubject = {
  subject_id: string;
  subject_name: string;
  topics: TrendTopic[];
};

// archived topics count (finished ones are often archived); the inner join to sessions
// keeps only studied topics, since unstarted ones say nothing about estimates
export async function findEstimationTrend(
  userId: string,
): Promise<TrendSubject[]> {
  const result = await pool.query<TrendTopic & Omit<TrendSubject, "topics">>(
    `SELECT s.id AS subject_id, s.name AS subject_name,
      t.id AS topic_id, t.name AS topic_name, t.created_at, t.is_archived,
      round(t.estimated_hours * 3600)::int AS estimated_seconds,
      sum(ss.duration_seconds)::int AS actual_seconds
    FROM subjects s
    JOIN topics t ON t.subject_id = s.id
    JOIN study_sessions ss ON ss.topic_id = t.id AND ss.user_id = $1
    WHERE s.user_id = $1 AND NOT s.is_archived
    GROUP BY s.id, t.id
    ORDER BY s.name, s.id, t.created_at, t.id`,
    [userId],
  );

  const subjects: TrendSubject[] = [];
  for (const { subject_id, subject_name, ...topic } of result.rows) {
    // rows arrive grouped by subject, so a new subject starts when the id changes
    if (subjects.at(-1)?.subject_id !== subject_id) {
      subjects.push({ subject_id, subject_name, topics: [] });
    }
    subjects.at(-1)!.topics.push(topic);
  }

  return subjects;
}
