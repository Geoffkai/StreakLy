import "dotenv/config";
import type { PoolClient } from "pg";
import { pool } from "../config/db";
import { removeProofs, supabaseAdmin } from "../lib/storage";

// one client for the whole run: BEGIN/COMMIT only work on a single connection, and pool.query may switch
let db: PoolClient;

// demo data for the test accounts so every screen has something to show:
// subjects + topics spread over ~6 weeks, ~5 weeks of sessions (a live streak and a longer past one),
// today's plan, an accepted friendship, shared sessions and reactions, and an estimation trend
// (older topics ran far over their estimates, newer ones land close).
// an optional third account (TEST_USER3) has no data at all and a pending request to A.
// re-runnable: it first deletes only what it creates (these subjects and their photos, today's plan,
// the A–B friendship, everything of the third account).
// run with: npm run seed

type Topic = { name: string; hours: number; createdDaysAgo: number; archived?: boolean };
type Subject = { name: string; archived?: boolean; topics: Topic[] };

const SUBJECTS_A: Subject[] = [
  {
    name: "CMSC 128",
    topics: [
      { name: "Course Orientation", hours: 0.5, createdDaysAgo: 42, archived: true },
      { name: "Requirements Engineering", hours: 2, createdDaysAgo: 38 },
      { name: "UML Diagrams", hours: 3, createdDaysAgo: 30 },
      { name: "Software Testing", hours: 2.5, createdDaysAgo: 20 },
      { name: "Agile and Scrum", hours: 1.5, createdDaysAgo: 9 },
    ],
  },
  {
    name: "Math 55",
    topics: [
      { name: "Limits and Continuity", hours: 2, createdDaysAgo: 40 },
      { name: "Partial Derivatives", hours: 3, createdDaysAgo: 24 },
      { name: "Multiple Integrals", hours: 4, createdDaysAgo: 5 }, // never studied: shows "Not started"
    ],
  },
  {
    name: "Physics 71",
    topics: [
      { name: "Kinematics", hours: 2, createdDaysAgo: 36 },
      { name: "Newton's Laws", hours: 2.5, createdDaysAgo: 26 },
      { name: "Work and Energy", hours: 3, createdDaysAgo: 14 },
    ],
  },
  {
    name: "STAT 105",
    topics: [
      { name: "Probability Rules", hours: 2, createdDaysAgo: 34 },
      { name: "Random Variables", hours: 3, createdDaysAgo: 16 },
    ],
  },
  {
    name: "PE 2",
    archived: true,
    topics: [{ name: "Swimming Drills", hours: 1, createdDaysAgo: 45 }],
  },
];

const SUBJECTS_B: Subject[] = [
  {
    name: "CMSC 142",
    topics: [
      { name: "Graph Algorithms", hours: 3, createdDaysAgo: 20 },
      { name: "Dynamic Programming", hours: 4, createdDaysAgo: 12 },
    ],
  },
  {
    name: "Math 55",
    topics: [{ name: "Partial Derivatives", hours: 3, createdDaysAgo: 15 }],
  },
];

// days ago that each account studied. A: a 6-day streak ending yesterday (today is left for you to log),
// and a 9-day run three weeks ago so "longest" beats "current". B: a short 4-day streak.
const DAYS_A = [1, 2, 3, 4, 5, 6, 10, 12, 17, 18, 19, 20, 21, 22, 23, 24, 25, 28, 31, 33];
const DAYS_B = [1, 2, 3, 4, 9, 10];

// A's 27 sessions in order, newest first (Multiple Integrals left out on purpose). each topic is studied
// only after it was created, and the minutes add up to the trend: in CMSC 128 the oldest topics ran
// 2.5x and 1.75x over, the newest ~1x; in Math 55 Limits ran 1.75x over, Partial Derivatives ~1x.
const ROTATION_A = [
  "Partial Derivatives", // day 1
  "Software Testing", // day 2
  "Agile and Scrum", // day 3
  "Partial Derivatives",
  "Probability Rules", // day 4
  "Random Variables", // day 5
  "Work and Energy", // day 6
  "Partial Derivatives",
  "Probability Rules", // day 10
  "Software Testing", // day 12
  "Software Testing",
  "Partial Derivatives", // day 17
  "UML Diagrams", // day 18
  "Limits and Continuity",
  "UML Diagrams", // day 19
  "Newton's Laws", // day 20
  "UML Diagrams", // day 21
  "Limits and Continuity",
  "Kinematics", // day 22
  "Requirements Engineering", // day 23
  "UML Diagrams", // day 24
  "Limits and Continuity",
  "Limits and Continuity", // day 25
  "Requirements Engineering", // day 28
  "Requirements Engineering", // day 31
  "Limits and Continuity", // day 33
  "Course Orientation",
];
const ROTATION_B = ["Graph Algorithms", "Dynamic Programming", "Partial Derivatives"];
const MINUTES = [50, 25, 90, 45, 30, 75, 60];
const REACTIONS = ["fire", "clap", "heart"];

function daysAgo(n: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// local "YYYY-MM-DD", same as the client's toLocalDate (D22)
function localDate(d: Date): string {
  return d.toLocaleDateString("en-CA");
}

async function userIdFor(envKey: string): Promise<string> {
  const email = process.env[envKey];
  const { rows } = await db.query<{ id: string }>(
    "SELECT p.id FROM profiles p JOIN auth.users u ON u.id = p.id WHERE lower(u.email) = lower($1)",
    [email],
  );
  if (!rows[0]) throw new Error(`${envKey} has no profile; log in once with that account first`);
  return rows[0].id;
}

// the third account is optional; the admin API creates it so nobody has to sign up by hand
async function ensureUser3(): Promise<string | null> {
  const email = process.env.TEST_USER3_EMAIL;
  const password = process.env.TEST_USER3_PASSWORD;
  if (!email || !password) return null;

  const { rows } = await db.query<{ id: string }>("SELECT id FROM auth.users WHERE lower(email) = lower($1)", [
    email,
  ]);
  if (rows[0]) return rows[0].id;

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: "Ari Cruz" },
  });
  if (error) throw error;
  return data.user.id;
}

async function createSubjects(userId: string, subjects: Subject[]) {
  const topicIds = new Map<string, string>(); // topic name -> id (names are unique within each account's seed)
  for (const s of subjects) {
    const { rows } = await db.query<{ id: string }>(
      "INSERT INTO subjects (user_id, name, is_archived) VALUES ($1, $2, $3) RETURNING id",
      [userId, s.name, s.archived ?? false],
    );
    for (const t of s.topics) {
      const topic = await db.query<{ id: string }>(
        `INSERT INTO topics (subject_id, name, estimated_hours, is_archived, created_at)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [rows[0].id, t.name, t.hours, t.archived ?? false, daysAgo(t.createdDaysAgo, 9)],
      );
      topicIds.set(t.name, topic.rows[0].id);
    }
  }
  return topicIds;
}

async function createSessions(
  userId: string,
  topicIds: Map<string, string>,
  days: number[],
  rotation: string[],
  shareEvery: number,
) {
  const shared: string[] = [];
  let turn = 0;
  for (const day of days) {
    const perDay = day % 3 === 0 ? 2 : 1; // some days have two sessions
    for (let k = 0; k < perDay; k++) {
      const topicId = topicIds.get(rotation[turn % rotation.length])!;
      const minutes = MINUTES[turn % MINUTES.length];
      const start = daysAgo(day, 15 + k * 3, (turn * 7) % 60);
      const end = new Date(start.getTime() + minutes * 60_000);
      const isShared = turn % shareEvery === 0;
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO study_sessions (user_id, topic_id, started_at, ended_at, duration_seconds, local_date, is_shared)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [userId, topicId, start, end, minutes * 60, localDate(start), isShared],
      );
      if (isShared) shared.push(rows[0].id);
      turn++;
    }
  }
  return shared;
}

async function react(userId: string, sessionIds: string[]) {
  for (const [i, id] of sessionIds.entries()) {
    if (i % 4 === 3) continue; // not every post gets a reaction
    await db.query(
      "INSERT INTO reactions (user_id, study_session_id, type) VALUES ($1, $2, $3)",
      [userId, id, REACTIONS[i % REACTIONS.length]],
    );
  }
}

async function main() {
  db = await pool.connect();
  const a = await userIdFor("TEST_USER_EMAIL");
  const b = await userIdFor("TEST_USER2_EMAIL");
  const c = await ensureUser3();
  // the reset below wipes the third account's data, so it must not be Sam or Mika
  if (c === a || c === b) throw new Error("TEST_USER3 must be a different account from TEST_USER and TEST_USER2");
  const today = localDate(new Date());

  await db.query("BEGIN"); // all or nothing: a failure leaves the accounts as they were
  try {
    // the delete below cascades away these sessions, so read their photo paths first
    const { rows: oldPhotos } = await db.query<{ proof_image_path: string }>(
      `SELECT ss.proof_image_path
       FROM study_sessions ss
       JOIN topics t ON t.id = ss.topic_id
       JOIN subjects s ON s.id = t.subject_id
       WHERE ss.proof_image_path IS NOT NULL
         AND ((s.user_id = $1 AND s.name = ANY($2)) OR (s.user_id = $3 AND s.name = ANY($4))
           OR s.user_id = $5)`,
      [a, SUBJECTS_A.map((s) => s.name), b, SUBJECTS_B.map((s) => s.name), c],
    );
    const photos = oldPhotos.map((r) => r.proof_image_path);

    // clean up the last seed (cascades remove topics, sessions, plan items and reactions)
    await db.query("DELETE FROM subjects WHERE user_id = $1 AND name = ANY($2)", [
      a,
      SUBJECTS_A.map((s) => s.name),
    ]);
    await db.query("DELETE FROM subjects WHERE user_id = $1 AND name = ANY($2)", [
      b,
      SUBJECTS_B.map((s) => s.name),
    ]);
    await db.query("DELETE FROM daily_plans WHERE user_id = $1 AND plan_date = $2", [a, today]);
    await db.query(
      `DELETE FROM friendships
       WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
      [a, b],
    );

    // made-up names so the feed reads like a real one (these are test accounts, not real people)
    await db.query("UPDATE profiles SET name = 'Sam Reyes' WHERE id = $1", [a]);
    await db.query("UPDATE profiles SET name = 'Mika Santos' WHERE id = $1", [b]);

    const topicsA = await createSubjects(a, SUBJECTS_A);
    const topicsB = await createSubjects(b, SUBJECTS_B);

    const sharedA = await createSessions(a, topicsA, DAYS_A, ROTATION_A, 3);
    const sharedB = await createSessions(b, topicsB, DAYS_B, ROTATION_B, 1);

    // two old sessions on the archived subject, so its time still shows in past weekly reports
    const swim = topicsA.get("Swimming Drills")!;
    for (const day of [40, 42]) {
      const start = daysAgo(day, 7);
      await db.query(
        `INSERT INTO study_sessions (user_id, topic_id, started_at, ended_at, duration_seconds, local_date)
         VALUES ($1, $2, $3, $4, 2700, $5)`,
        [a, swim, start, new Date(start.getTime() + 2_700_000), localDate(start)],
      );
    }

    // today's plan for A: three topics, one already partly studied over the week
    const plan = await db.query<{ id: string }>(
      "INSERT INTO daily_plans (user_id, plan_date) VALUES ($1, $2) RETURNING id",
      [a, today],
    );
    for (const name of ["Partial Derivatives", "Software Testing", "Probability Rules"]) {
      await db.query(
        "INSERT INTO daily_plan_items (daily_plan_id, topic_id) VALUES ($1, $2)",
        [plan.rows[0].id, topicsA.get(name)],
      );
    }

    await db.query(
      `INSERT INTO friendships (requester_id, addressee_id, status, responded_at)
       VALUES ($1, $2, 'accepted', now() - interval '20 days')`,
      [b, a],
    );
    await react(b, sharedA);
    await react(a, sharedB);

    // the third account starts empty every run, with one request waiting for A
    if (c) {
      await db.query("DELETE FROM subjects WHERE user_id = $1", [c]);
      await db.query("DELETE FROM daily_plans WHERE user_id = $1", [c]);
      await db.query("DELETE FROM reactions WHERE user_id = $1", [c]);
      await db.query("DELETE FROM friendships WHERE requester_id = $1 OR addressee_id = $1", [c]);
      await db.query("UPDATE profiles SET name = 'Ari Cruz' WHERE id = $1", [c]);
      await db.query(
        "INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2)",
        [c, a],
      );
    }

    await db.query("COMMIT");
    // files go only after the commit, so a failed run never leaves rows pointing at deleted photos
    await removeProofs(photos);

    console.log("Seeded:");
    console.log(`  Sam Reyes (TEST_USER):    ${SUBJECTS_A.length} subjects, ${topicsA.size} topics, ${DAYS_A.length} study days, ${sharedA.length} shared, plan for ${today}`);
    console.log(`  Mika Santos (TEST_USER2): ${SUBJECTS_B.length} subjects, ${topicsB.size} topics, ${DAYS_B.length} study days, ${sharedB.length} shared`);
    console.log("  Friends since 20 days ago, with reactions both ways.");
    console.log("  Sam: current streak 6, longest 9; estimation trend in CMSC 128 (2.5x -> 1x) and Math 55 (1.75x -> 1x).");
    console.log(
      c
        ? "  Ari Cruz (TEST_USER3): no data, pending friend request to Sam."
        : "  TEST_USER3_EMAIL / TEST_USER3_PASSWORD not set: skipped the third account.",
    );
    if (photos.length > 0) console.log(`  Removed ${photos.length} old proof photo(s).`);
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
