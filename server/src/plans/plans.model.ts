import { pool } from "../config/db";

export type PlanItem = {
  topic_id: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  estimated_hours: number;
};

export async function findPlanItems(
  userId: string,
  date: string,
): Promise<PlanItem[]> {
  const result = await pool.query<PlanItem>(
    `SELECT t.id AS topic_id, t.name AS topic_name, s.id AS subject_id, s.name AS subject_name,
      t.estimated_hours::float AS estimated_hours
    FROM daily_plans p
    JOIN daily_plan_items i ON i.daily_plan_id = p.id
    JOIN topics t ON t.id = i.topic_id
    JOIN subjects s ON s.id = t.subject_id
    WHERE p.user_id = $1 AND p.plan_date = $2
    ORDER BY i.created_at, t.name`,
    [userId, date],
  );

  return result.rows;
}

// one statement: if the topic isn't this user's, no plan row is created either,
// and a duplicate item (23505) rolls back the plan upsert with it
export async function addPlanItem(
  userId: string,
  date: string,
  topicId: string,
): Promise<PlanItem | undefined> {
  const result = await pool.query<PlanItem>(
    `WITH topic AS (
      SELECT t.id, t.name, t.estimated_hours, s.id AS subject_id, s.name AS subject_name
      FROM topics t
      JOIN subjects s ON s.id = t.subject_id
      WHERE t.id = $3 AND s.user_id = $1
    ), plan AS (
      INSERT INTO daily_plans (user_id, plan_date)
      SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM topic)
      -- DO NOTHING returns no row for an existing plan; this no-op update does
      ON CONFLICT (user_id, plan_date) DO UPDATE SET plan_date = EXCLUDED.plan_date
      RETURNING id
    ), item AS (
      INSERT INTO daily_plan_items (daily_plan_id, topic_id)
      SELECT plan.id, topic.id FROM plan, topic
      RETURNING topic_id
    )
    SELECT topic.id AS topic_id, topic.name AS topic_name, topic.subject_id, topic.subject_name,
      topic.estimated_hours::float AS estimated_hours
    FROM item JOIN topic ON topic.id = item.topic_id`,
    [userId, date, topicId],
  );

  return result.rows[0];
}

// items only ever hold the user's own topics, so owning the plan is enough
export async function deletePlanItem(
  userId: string,
  date: string,
  topicId: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM daily_plan_items i
    USING daily_plans p
    WHERE i.daily_plan_id = p.id AND p.user_id = $1 AND p.plan_date = $2 AND i.topic_id = $3
    RETURNING i.id`,
    [userId, date, topicId],
  );

  return result.rows[0] !== undefined;
}
