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
