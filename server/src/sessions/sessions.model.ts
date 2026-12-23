import { pool } from "../config/db";
import type { Session, SessionWithNames } from "../contract/api";

// pg turns a `date` into a JS Date at midnight *local time*; in UTC that's the
// day before (tested: "2026-11-26" came back as "2026-11-25T16:00:00.000Z").
// ::text keeps it as "2026-11-26".
const COLUMNS = `ss.id, ss.topic_id, ss.started_at, ss.ended_at, ss.duration_seconds,
ss.local_date::text AS local_date, ss.is_shared, ss.proof_image_path`;

//6 values is too many to pass in order without mixing them up, so use one object
export type NewSession = {
  topicId: string;
  startedAt: Date;
  endedAt: Date;
  durationSeconds: number;
  localDate: string;
  isShared: boolean;
};

export async function createSession(
  s: NewSession,
  userId: string,
): Promise<Session | undefined> {
  // INSERT ... SELECT inserts nothing unless this user owns the topic -> undefined -> 404
  const result = await pool.query<Session>(
    `INSERT INTO study_sessions AS ss
        (user_id, topic_id, started_at, ended_at, duration_seconds, local_date, is_shared)
    SELECT s.user_id, t.id, $2, $3, $4, $5, $6
    FROM topics t
    JOIN subjects s ON s.id = t.subject_id
    WHERE t.id = $1 AND s.user_id = $7
    RETURNING ${COLUMNS}`,
    [
      s.topicId,
      s.startedAt,
      s.endedAt,
      s.durationSeconds,
      s.localDate,
      s.isShared,
      userId,
    ],
  );
  return result.rows[0];
}

export type SessionFilters = {
  subjectId: string | null;
  from: string | null;
  to: string | null;
};

export async function findSessions(
  userId: string,
  f: SessionFilters,
): Promise<SessionWithNames[]> {
  // `($2::uuid IS NULL OR ..,)`: when a filter isn't sent, that line is always true,
  // so one fixed query handles every combination of filters
  const result = await pool.query<SessionWithNames>(
    `SELECT ${COLUMNS}, t.name AS topic_name, s.id AS subject_id, s.name AS subject_name
    FROM study_sessions ss
    JOIN topics t ON t.id = ss.topic_id
    JOIN subjects s ON s.id = t.subject_id
    WHERE ss.user_id = $1
      AND ($2::uuid IS NULL OR s.id = $2)
      AND ($3::date IS NULL OR ss.local_date >= $3)
      AND ($4::date IS NULL OR ss.local_date <= $4)
    ORDER BY ss.started_at DESC`,
    [userId, f.subjectId, f.from, f.to],
  );

  return result.rows;
}

// sesisons have their own user_id, so no join is needed (unlike topics)
export async function updateSessionShared(
  isShared: boolean,
  sessionId: string,
  userId: string,
): Promise<Session | undefined> {
  const result = await pool.query<Session>(
    `
    UPDATE study_sessions ss
    SET is_shared = $1
    WHERE ss.id = $2 AND ss.user_id = $3
    RETURNING ${COLUMNS}`,
    [isShared, sessionId, userId],
  );

  return result.rows[0];
}

// shortens only, from the same start. The check is in the WHERE, so two requests at once
// can't lengthen it. undefined when it's already shorter or isn't this user's
export async function shortenSession(
  durationSeconds: number,
  sessionId: string,
  userId: string,
): Promise<Session | undefined> {
  // the saved duration was rounded, so an unchanged one could move the end later without least()
  const result = await pool.query<Session>(
    `
    UPDATE study_sessions ss
    SET duration_seconds = $1::int,
        ended_at = least(ss.ended_at, ss.started_at + $1::int * interval '1 second')
    WHERE ss.id = $2 AND ss.user_id = $3 AND ss.duration_seconds >= $1::int
    RETURNING ${COLUMNS}`,
    [durationSeconds, sessionId, userId],
  );

  return result.rows[0];
}

// undefined when it doesn't exist or isn't this user's
export async function deleteSession(
  sessionId: string,
  userId: string,
): Promise<{ id: string } | undefined> {
  const result = await pool.query<{ id: string }>(
    `
    DELETE FROM study_sessions
    WHERE id = $1 AND user_id = $2
    RETURNING id`,
    [sessionId, userId],
  );

  return result.rows[0];
}

export async function findSessionProof(
  sessionId: string,
  userId: string,
): Promise<{ id: string; proof_image_path: string | null } | undefined> {
  // the stored id, not the url's spelling of it, names the photo folder
  const result = await pool.query<{ id: string; proof_image_path: string | null }>(
    `SELECT id, proof_image_path FROM study_sessions WHERE id = $1 AND user_id = $2`,
    [sessionId, userId],
  );

  return result.rows[0];
}

// null clears the photo
export async function updateSessionProof(
  path: string | null,
  sessionId: string,
  userId: string,
): Promise<Session | undefined> {
  const result = await pool.query<Session>(
    `
    UPDATE study_sessions ss
    SET proof_image_path = $1
    WHERE ss.id = $2 AND ss.user_id = $3
    RETURNING ${COLUMNS}`,
    [path, sessionId, userId],
  );

  return result.rows[0];
}
