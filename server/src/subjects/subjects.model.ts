import { pool } from "../config/db";

/** A subject as returned by the API. `user_id` is deliberately left out. */
export type Subject = {
  id: string;
  name: string;
  is_archived: boolean;
};

/** Returns all of a user's subjects, including archived ones, newest first. */
export async function findSubjectsByUser(userId: string): Promise<Subject[]> {
  const result = await pool.query<Subject>(
    "SELECT id, name, is_archived FROM subjects WHERE user_id = $1 ORDER BY created_at DESC",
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
    "INSERT INTO subjects (name, user_id) VALUES ($1, $2) RETURNING id, name, is_archived",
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
    "UPDATE subjects SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING id, name, is_archived",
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
    "UPDATE subjects SET is_archived = $1 WHERE id = $2 AND user_id = $3 RETURNING id, name, is_archived",
    [isArchived, subjectId, userId],
  );

  return result.rows[0];
}
