import { pool } from "../config/db";

export type ReactionType = "fire" | "clap" | "heart";

export type Post = {
  id: string;
  user_id: string;
  user_name: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  duration_seconds: number;
  started_at: Date;
  local_date: string;
  reactions: Record<ReactionType, number>;
  my_reaction: ReactionType | null;
  proof_image_path: string | null;
};

export type Reaction = {
  session_id: string;
  type: ReactionType;
};

// NFR_1: a session is visible to caller $1 only if it is shared, not theirs,
// and its owner is an accepted friend in either direction
const VISIBLE_TO_CALLER = `ss.is_shared
  AND ss.user_id <> $1
  AND EXISTS (
    SELECT 1 FROM friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = $1 AND f.addressee_id = ss.user_id)
        OR (f.addressee_id = $1 AND f.requester_id = ss.user_id))
  )`;

// shortcut: newest 50 only, add cursor paging if feeds get long
export async function findFeed(userId: string): Promise<Post[]> {
  // FILTER counts each reaction type in one pass; max() just picks the caller's
  // single reaction (one per user per session), or null
  const result = await pool.query<Post>(
    `SELECT ss.id, ss.user_id, p.name AS user_name, t.name AS topic_name,
      s.id AS subject_id, s.name AS subject_name, ss.duration_seconds, ss.started_at,
      ss.local_date::text AS local_date, ss.proof_image_path,
      json_build_object(
        'fire', count(r.id) FILTER (WHERE r.type = 'fire'),
        'clap', count(r.id) FILTER (WHERE r.type = 'clap'),
        'heart', count(r.id) FILTER (WHERE r.type = 'heart')
      ) AS reactions,
      max(r.type) FILTER (WHERE r.user_id = $1) AS my_reaction
    FROM study_sessions ss
    JOIN profiles p ON p.id = ss.user_id
    JOIN topics t ON t.id = ss.topic_id
    JOIN subjects s ON s.id = t.subject_id
    LEFT JOIN reactions r ON r.study_session_id = ss.id
    WHERE ${VISIBLE_TO_CALLER}
    GROUP BY ss.id, p.name, t.name, s.id
    ORDER BY ss.started_at DESC, ss.id
    LIMIT 50`,
    [userId],
  );

  return result.rows;
}

// the SELECT yields the session only if the caller may see it, so a hidden
// session inserts (or updates) nothing -> undefined -> 404
export async function upsertReaction(
  sessionId: string,
  type: ReactionType,
  userId: string,
): Promise<Reaction | undefined> {
  const result = await pool.query<Reaction>(
    `INSERT INTO reactions (user_id, study_session_id, type)
    SELECT $1, ss.id, $3
    FROM study_sessions ss
    WHERE ss.id = $2 AND ${VISIBLE_TO_CALLER}
    ON CONFLICT (user_id, study_session_id) DO UPDATE SET type = EXCLUDED.type
    RETURNING study_session_id AS session_id, type`,
    [userId, sessionId, type],
  );

  return result.rows[0];
}

export async function deleteReaction(
  sessionId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM reactions
    WHERE study_session_id = $1 AND user_id = $2
    RETURNING id`,
    [sessionId, userId],
  );

  return result.rows[0] !== undefined;
}
