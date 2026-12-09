import "dotenv/config";
import { pool } from "../config/db";

// dev only: gives the third test account (TEST_USER3, "Ari Cruz") a streak of any length, to see the milestones.
// one 25-minute session a day on a "Streak demo" subject, ending yesterday, so today is left to log:
// a 364-day run turns into One year the moment a session is logged today.
// re-runnable: each run replaces the last one. `npm run seed` wipes it again (Ari starts empty there).
// run with: npm run streak -- 366   (any number of days, 0 removes it)

const SUBJECT = "Streak demo";
const MAX_DAYS = 800;

function daysAgo(n: number, hour: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  const days = Number(process.argv[2] ?? 366);
  if (!Number.isInteger(days) || days < 0 || days > MAX_DAYS) {
    throw new Error(`Give a whole number of days from 0 to ${MAX_DAYS}, e.g. npm run streak -- 366`);
  }

  const emails = ["TEST_USER_EMAIL", "TEST_USER2_EMAIL", "TEST_USER3_EMAIL"].map((k) => process.env[k]?.toLowerCase());
  if (!emails[2]) throw new Error("TEST_USER3_EMAIL is not set");
  // never touch Sam or Mika: the demo script counts on their streaks
  if (emails[2] === emails[0] || emails[2] === emails[1]) {
    throw new Error("TEST_USER3 must be a different account from TEST_USER and TEST_USER2");
  }

  const db = await pool.connect();
  try {
    const { rows } = await db.query<{ id: string }>(
      "SELECT p.id FROM profiles p JOIN auth.users u ON u.id = p.id WHERE lower(u.email) = $1",
      [emails[2]],
    );
    if (!rows[0]) throw new Error("TEST_USER3 has no profile; run npm run seed or log in once with it first");
    const userId = rows[0].id;

    await db.query("BEGIN");
    // the cascade removes the last run's topic and sessions
    await db.query("DELETE FROM subjects WHERE user_id = $1 AND name = $2", [userId, SUBJECT]);
    if (days > 0) {
      const subject = await db.query<{ id: string }>(
        "INSERT INTO subjects (user_id, name) VALUES ($1, $2) RETURNING id",
        [userId, SUBJECT],
      );
      const topic = await db.query<{ id: string }>(
        "INSERT INTO topics (subject_id, name, estimated_hours, created_at) VALUES ($1, $2, $3, $4) RETURNING id",
        [subject.rows[0].id, "Daily review", 999, daysAgo(days, 8)],
      );
      // one insert for every day: local_date follows this machine's time zone, like the seed's
      await db.query(
        `INSERT INTO study_sessions (user_id, topic_id, started_at, ended_at, duration_seconds, local_date)
         SELECT $1, $2, s, s + interval '25 minutes', 1500, (s AT TIME ZONE $4)::date
         FROM unnest($3::timestamptz[]) AS s`,
        [
          userId,
          topic.rows[0].id,
          Array.from({ length: days }, (_, i) => daysAgo(i + 1, 16)),
          Intl.DateTimeFormat().resolvedOptions().timeZone,
        ],
      );
    }
    await db.query("COMMIT");
    console.log(
      days > 0
        ? `Ari (TEST_USER3): ${days}-day streak ending yesterday. Log a session today to make it ${days + 1}.`
        : "Ari (TEST_USER3): streak demo removed.",
    );
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
