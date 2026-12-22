import { pool } from "../config/db";
import type { ImportSubjectsResponse, Subject } from "../contract/api";

// pg returns numeric as a string and date as a Date, so both are cast
const COLUMNS =
  "id, name, is_archived, units::float AS units, exam_date::text AS exam_date";

/** Returns all of a user's subjects, including archived ones, newest first. */
export async function findSubjectsByUser(userId: string): Promise<Subject[]> {
  const result = await pool.query<Subject>(
    // name breaks the tie: one import gives its rows the same created_at
    `SELECT ${COLUMNS} FROM subjects WHERE user_id = $1 ORDER BY created_at DESC, name`,
    [userId],
  );

  return result.rows;
}

/**
 * Inserts a subject for a user and returns the new row.
 *
 * @throws DatabaseError 23505 if the user already has this name.
 */
export async function createSubject(
  name: string,
  userId: string,
): Promise<Subject> {
  const result = await pool.query<Subject>(
    `INSERT INTO subjects (name, user_id) VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [name, userId],
  );

  return result.rows[0];
}

/**
 * Renames a subject only if it belongs to the user.
 *
 * @returns The updated subject, or undefined if no row matched.
 * @throws DatabaseError 23505 if the name is taken, or 22P02 if the id isn't a UUID.
 */
export async function updateSubjectName(
  name: string,
  subjectId: string,
  userId: string,
): Promise<Subject | undefined> {
  // `AND user_id` stops one user from changing another user's subject.
  const result = await pool.query<Subject>(
    `UPDATE subjects SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING ${COLUMNS}`,
    [name, subjectId, userId],
  );

  return result.rows[0];
}

/**
 * Sets a subject's archived flag only if it belongs to the user.
 *
 * @returns The updated subject, or undefined if no row matched.
 * @throws DatabaseError 22P02 if the id isn't a UUID.
 */
export async function updateSubjectArchived(
  isArchived: boolean,
  subjectId: string,
  userId: string,
): Promise<Subject | undefined> {
  const result = await pool.query<Subject>(
    `UPDATE subjects SET is_archived = $1 WHERE id = $2 AND user_id = $3 RETURNING ${COLUMNS}`,
    [isArchived, subjectId, userId],
  );

  return result.rows[0];
}

/**
 * Sets or clears (null) a subject's exam date only if it belongs to the user.
 *
 * @returns The updated subject, or undefined if no row matched.
 * @throws DatabaseError 22P02 if the id isn't a UUID.
 */
export async function updateSubjectExamDate(
  examDate: string | null,
  subjectId: string,
  userId: string,
): Promise<Subject | undefined> {
  const result = await pool.query<Subject>(
    `UPDATE subjects SET exam_date = $1 WHERE id = $2 AND user_id = $3 RETURNING ${COLUMNS}`,
    [examDate, subjectId, userId],
  );

  return result.rows[0];
}

/**
 * Adds a list of courses to the user's subjects in one statement, so it applies
 * whole or not at all. A name they already have (ignoring case) is restored and
 * gets the new units, keeping its own spelling; the rest are inserted.
 * Topics and exam dates are never touched.
 *
 * @param subjects Already deduplicated by lowercased name (parseImportSubjects).
 */
export async function importSubjects(
  subjects: { name: string; units: number | null }[],
  userId: string,
): Promise<ImportSubjectsResponse> {
  // matched picks one existing row per course: active first, then the exact spelling, then oldest.
  // ON CONFLICT only covers a name added by another request while this one runs;
  // xmax = 0 tells a real insert from that fallback update
  const result = await pool.query<ImportSubjectsResponse>(
    `WITH input AS (
      SELECT i.name, i.units FROM unnest($2::text[], $3::numeric[]) AS i(name, units)
    ),
    matched AS (
      SELECT DISTINCT ON (i.name) i.name, i.units, s.id
      FROM input i
      JOIN subjects s ON s.user_id = $1::uuid AND lower(s.name) = lower(i.name)
      ORDER BY i.name, s.is_archived, (s.name = i.name) DESC, s.created_at, s.id
    ),
    updated AS (
      UPDATE subjects s SET units = coalesce(m.units, s.units), is_archived = false
      FROM matched m WHERE s.id = m.id AND s.user_id = $1::uuid
      RETURNING s.id
    ),
    inserted AS (
      INSERT INTO subjects (user_id, name, units)
      SELECT $1::uuid, i.name, i.units FROM input i
      WHERE NOT EXISTS (SELECT 1 FROM matched m WHERE m.name = i.name)
      ON CONFLICT (user_id, name) DO UPDATE
        SET units = coalesce(EXCLUDED.units, subjects.units), is_archived = false
      RETURNING (xmax = 0) AS created
    )
    SELECT
      (SELECT count(*) FROM inserted WHERE created)::int AS created,
      ((SELECT count(*) FROM updated) + (SELECT count(*) FROM inserted WHERE NOT created))::int AS updated`,
    [userId, subjects.map((s) => s.name), subjects.map((s) => s.units)],
  );

  return result.rows[0];
}
