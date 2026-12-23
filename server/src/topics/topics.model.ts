import { pool } from "../config/db";
import type { Topic, TopicNote } from "../contract/api";

//pg returns `numeric` as a string ("2.50"), so cast it to a JS number
const COLUMNS =
  "t.id, t.subject_id, t.name, t.estimated_hours::float AS estimated_hours, t.is_archived, t.study_url";

export async function findTopicsBySubject(
  subjectId: string,
  userId: string,
): Promise<Topic[]> {
  const result = await pool.query<Topic>(
    `SELECT ${COLUMNS}
    FROM topics t
    JOIN subjects s ON s.id = t.subject_id
    WHERE t.subject_id = $1 AND s.user_id = $2
    ORDER BY t.created_at DESC`,
    [subjectId, userId],
  );

  return result.rows;
}

// INSERT ... SELECT copies the subject id only if this user owns the subject;
// otherwise 0 rows are inserted -> undefined -> the controller sends 404
export async function createTopic(
  subjectId: string,
  name: string,
  hours: number,
  studyUrl: string | null,
  userId: string,
): Promise<Topic | undefined> {
  const result = await pool.query<Topic>(
    `INSERT INTO topics AS t (subject_id, name, estimated_hours, study_url)
    SELECT id, $2, $3, $5 FROM subjects s
    WHERE s.id = $1 AND s.user_id = $4
    RETURNING ${COLUMNS}`,
    [subjectId, name, hours, userId, studyUrl],
  );

  return result.rows[0];
}

export async function updateTopic(
  topicId: string,
  name: string,
  hours: number,
  userId: string,
): Promise<Topic | undefined> {
  const result = await pool.query<Topic>(
    `UPDATE topics t SET name = $1, estimated_hours = $2
    FROM subjects s
    WHERE t.id = $3 AND s.id = t.subject_id AND s.user_id = $4
    RETURNING ${COLUMNS}`,
    [name, hours, topicId, userId],
  );

  return result.rows[0];
}

export async function updateTopicArchived(
  topicId: string,
  isArchived: boolean,
  userId: string,
): Promise<Topic | undefined> {
  const result = await pool.query<Topic>(
    `UPDATE topics t SET is_archived = $1
        FROM subjects s
        WHERE t.id = $2 AND s.id = t.subject_id AND s.user_id = $3 
        RETURNING ${COLUMNS}`,
    [isArchived, topicId, userId],
  );

  return result.rows[0];
}

// null clears the link
export async function updateTopicStudyUrl(
  topicId: string,
  studyUrl: string | null,
  userId: string,
): Promise<Topic | undefined> {
  const result = await pool.query<Topic>(
    `UPDATE topics t SET study_url = $1
    FROM subjects s
    WHERE t.id = $2 AND s.id = t.subject_id AND s.user_id = $3
    RETURNING ${COLUMNS}`,
    [studyUrl, topicId, userId],
  );

  return result.rows[0];
}

// null clears the note. A device clock may run ahead of the server, so the note is never
// dated before the topic's latest session, which would hide it at once (greatest skips nulls)
export async function updateTopicNextNote(
  topicId: string,
  note: string | null,
  userId: string,
): Promise<TopicNote | undefined> {
  const result = await pool.query<TopicNote>(
    `UPDATE topics t SET next_note = $1::text,
      next_note_at = CASE WHEN $1::text IS NOT NULL THEN
        greatest(now(), (SELECT max(started_at) FROM study_sessions WHERE topic_id = t.id)) END
    FROM subjects s
    WHERE t.id = $2 AND s.id = t.subject_id AND s.user_id = $3
    RETURNING t.next_note, t.next_note_at`,
    [note, topicId, userId],
  );

  return result.rows[0];
}
