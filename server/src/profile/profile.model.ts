import { pool } from "../config/db";
import type { Profile } from "../contract/api";

export async function findProfile(
  userId: string,
): Promise<Profile | undefined> {
  // $1 placeholder, never string concatenation: prevents SQL injection.
  // userId comes from the verified token, never from the request body.
  // ::int because pg sends count() and sum() back as strings
  const result = await pool.query<Profile>(
    `SELECT p.name, p.created_at, p.study_time,
      (SELECT coalesce(sum(duration_seconds), 0)::int FROM study_sessions WHERE user_id = p.id) AS total_seconds,
      (SELECT count(*)::int FROM study_sessions WHERE user_id = p.id) AS session_count,
      (SELECT count(*)::int FROM subjects WHERE user_id = p.id AND NOT is_archived) AS subject_count,
      (SELECT count(*)::int FROM friendships
        WHERE status = 'accepted' AND p.id IN (requester_id, addressee_id)) AS friend_count
    FROM profiles p
    WHERE p.id = $1`,
    [userId],
  );

  return result.rows[0];
}

export async function updateProfileName(
  name: string,
  userId: string,
): Promise<{ name: string } | undefined> {
  const result = await pool.query<{ name: string }>(
    "UPDATE profiles SET name = $1 WHERE id = $2 RETURNING name",
    [name, userId],
  );

  return result.rows[0];
}

// null clears it
export async function updateProfileStudyTime(
  studyTime: string | null,
  userId: string,
): Promise<{ study_time: string | null } | undefined> {
  const result = await pool.query<{ study_time: string | null }>(
    "UPDATE profiles SET study_time = $1 WHERE id = $2 RETURNING study_time",
    [studyTime, userId],
  );

  return result.rows[0];
}

export async function findProofPaths(userId: string): Promise<string[]> {
  const result = await pool.query<{ proof_image_path: string }>(
    `SELECT proof_image_path FROM study_sessions
    WHERE user_id = $1 AND proof_image_path IS NOT NULL`,
    [userId],
  );

  return result.rows.map((r) => r.proof_image_path);
}
