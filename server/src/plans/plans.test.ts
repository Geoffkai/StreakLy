import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

const DAY = "2020-09-01"; //the main plan the tests build up
const EMPTY_DAY = "2020-09-02"; //only ever sees a rejected POST

let token: string;
let userId: string;
let subjectId: string;
let topicAId: string; //1.5 hours
let topicBId: string; //0.25 hours

function getPlan(date: string) {
  return request(app)
    .get(`/plans/${date}`)
    .set("Authorization", `Bearer ${token}`);
}

function postItem(date: string, body: object) {
  return request(app)
    .post(`/plans/${date}/items`)
    .set("Authorization", `Bearer ${token}`)
    .send(body);
}

function deleteItem(date: string, topicId: string) {
  return request(app)
    .delete(`/plans/${date}/items/${topicId}`)
    .set("Authorization", `Bearer ${token}`);
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Plans Test Subject" });
  subjectId = subjectRes.body.subject.id;

  const topicARes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({ subject_id: subjectId, name: "Topic A", estimated_hours: 1.5 });
  topicAId = topicARes.body.topic.id;

  const topicBRes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({ subject_id: subjectId, name: "Topic B", estimated_hours: 0.25 });
  topicBId = topicBRes.body.topic.id;
});

afterAll(async () => {
  //deleting a plan also deletes its items (on delete cascade)
  await pool.query(
    "DELETE FROM daily_plans WHERE user_id = $1 AND plan_date BETWEEN '2020-09-01' AND '2020-09-30'",
    [userId],
  );
  await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
    subjectId,
    userId,
  ]);
  await pool.end();
});

describe("GET /plans/:date", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get(`/plans/${DAY}`);

    expect(res.status).toBe(401);
  });

  test("returns an empty plan for a day with no plan yet", async () => {
    const res = await getPlan(DAY);

    expect(res.status).toBe(200);
    expect(res.body.plan).toEqual({
      date: DAY,
      items: [],
      total_estimated_hours: 0,
    });
  });

  test("rejects a date that doesn't exist on the calendar", async () => {
    const res = await getPlan("2020-09-31");

    expect(res.status).toBe(422);
  });

  test("rejects a date that isn't YYYY-MM-DD", async () => {
    const res = await getPlan("tomorrow");

    expect(res.status).toBe(422);
  });
});

describe("POST /plans/:date/items", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .post(`/plans/${DAY}/items`)
      .send({ topic_id: topicAId });

    expect(res.status).toBe(401);
  });

  test("adds a topic with its names and hours", async () => {
    const res = await postItem(DAY, { topic_id: topicAId });

    expect(res.status).toBe(201);
    expect(res.body.item).toEqual({
      topic_id: topicAId,
      topic_name: "Topic A",
      subject_id: subjectId,
      subject_name: "Plans Test Subject",
      estimated_hours: 1.5,
    });
  });

  test("adds a second topic and the day's total sums both", async () => {
    const post = await postItem(DAY, { topic_id: topicBId });
    expect(post.status).toBe(201);

    const res = await getPlan(DAY);

    expect(res.status).toBe(200);
    expect(res.body.plan.items.map((i: { topic_id: string }) => i.topic_id)).toEqual([
      topicAId,
      topicBId,
    ]);
    expect(res.body.plan.total_estimated_hours).toBe(1.75);
  });

  test("rejects a topic that's already in the plan", async () => {
    const res = await postItem(DAY, { topic_id: topicAId });

    expect(res.status).toBe(409);
  });

  test("returns 404 for a topic that doesn't exist or isn't yours, leaving the plan as it was", async () => {
    const res = await postItem(DAY, { topic_id: NIL_ID });

    expect(res.status).toBe(404);

    const plan = await getPlan(DAY);
    expect(plan.body.plan.items).toHaveLength(2);
    expect(plan.body.plan.total_estimated_hours).toBe(1.75);
  });

  test("a rejected topic on a fresh day creates no plan", async () => {
    const res = await postItem(EMPTY_DAY, { topic_id: NIL_ID });

    expect(res.status).toBe(404);

    const plan = await getPlan(EMPTY_DAY);
    expect(plan.body.plan.items).toEqual([]);
    expect(plan.body.plan.total_estimated_hours).toBe(0);

    //the GET can't tell an empty plan row from none, so check the table
    const rows = await pool.query(
      "SELECT 1 FROM daily_plans WHERE user_id = $1 AND plan_date = $2",
      [userId, EMPTY_DAY],
    );
    expect(rows.rowCount).toBe(0);
  });

  test("returns 404 when topic_id isn't a uuid", async () => {
    const res = await postItem(DAY, { topic_id: "not-a-uuid" });

    expect(res.status).toBe(404);
  });

  test("rejects a missing topic_id", async () => {
    const res = await postItem(DAY, {});

    expect(res.status).toBe(422);
  });

  test("rejects a topic_id that isn't a string", async () => {
    const res = await postItem(DAY, { topic_id: 123 });

    expect(res.status).toBe(422);
  });

  test("rejects a date that doesn't exist on the calendar", async () => {
    const res = await postItem("2020-09-31", { topic_id: topicAId });

    expect(res.status).toBe(422);
  });

  test("rejects a date that isn't YYYY-MM-DD", async () => {
    const res = await postItem("tomorrow", { topic_id: topicAId });

    expect(res.status).toBe(422);
  });

  test("keeps plans per day", async () => {
    const post = await postItem("2020-09-10", { topic_id: topicAId });
    expect(post.status).toBe(201);

    const res = await getPlan("2020-09-11");

    expect(res.status).toBe(200);
    expect(res.body.plan.items).toEqual([]);
    expect(res.body.plan.total_estimated_hours).toBe(0);
  });
});

describe("DELETE /plans/:date/items/:topicId", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).delete(`/plans/${DAY}/items/${topicAId}`);

    expect(res.status).toBe(401);
  });

  test("removes a topic, then 404s when it's removed again", async () => {
    const first = await deleteItem(DAY, topicAId);

    expect(first.status).toBe(204);

    const plan = await getPlan(DAY);
    expect(plan.body.plan.items.map((i: { topic_id: string }) => i.topic_id)).toEqual([
      topicBId,
    ]);
    expect(plan.body.plan.total_estimated_hours).toBe(0.25);

    const second = await deleteItem(DAY, topicAId);

    expect(second.status).toBe(404);
  });

  test("returns 404 for a topicId that isn't a uuid", async () => {
    const res = await deleteItem(DAY, "not-a-uuid");

    expect(res.status).toBe(404);
  });

  test("rejects a date that doesn't exist on the calendar", async () => {
    const res = await deleteItem("2020-09-31", topicBId);

    expect(res.status).toBe(422);
  });

  test("rejects a date that isn't YYYY-MM-DD", async () => {
    const res = await deleteItem("tomorrow", topicBId);

    expect(res.status).toBe(422);
  });
});
