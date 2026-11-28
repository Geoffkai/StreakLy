import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

let token: string;
let userId: string;
let subjectId: string; //a subject every test can put topics in
let topicId: string; //filled in by the "creates a topic" test, used by the PATCH tests

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  //set up through the API itself, like the client would
  // the test setup or fixture: creating whatever the thing you're testing depends on
  const res = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Topics Test Subject" });

  subjectId = res.body.subject.id;
});

afterAll(async () => {
  //deleting the subjects also deletes their topics (on delete cascade)
  await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
    subjectId,
    userId,
  ]);
  await pool.end();
});

describe("POST /topics", () => {
  test("creates a topic with a trimmed name and numeric hours", async () => {
    const res = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${token}`)
      .send({ subject_id: subjectId, name: " Limits ", estimated_hours: 2.5 });

    expect(res.status).toBe(201);
    expect(res.body.topic.name).toBe("Limits");
    expect(res.body.topic.estimated_hours).toBe(2.5);

    topicId = res.body.topic.id;
  });

  test("rejects a duplicate name in the same subject", async () => {
    const res = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${token}`)
      .send({ subject_id: subjectId, name: "Limits", estimated_hours: 1 });

    expect(res.status).toBe(409);
  });

  test("rejects hours of zero", async () => {
    const res = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${token}`)
      .send({ subject_id: subjectId, name: "Limits", estimated_hours: 0 });

    expect(res.status).toBe(422);
  });

  test("returns 404 when the subject doesn't exist or isn't yours", async () => {
    const res = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${token}`)
      .send({ subject_id: NIL_ID, name: "Derivatives", estimated_hours: 1 });

    expect(res.status).toBe(404);
  });
});

describe("GET /topics", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get(`/topics?subjectId=${subjectId}`);

    expect(res.status).toBe(401);
  });

  test("requires subjectId", async () => {
    const res = await request(app)
      .get("/topics")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(422);
  });

  test("lists the subject's topics", async () => {
    const res = await request(app)
      .get(`/topics?subjectId=${subjectId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.topics).toHaveLength(1);
  });
});

describe("PATCH /topics/:id", () => {
  test("edits the name and hours", async () => {
    const res = await request(app)
      .patch(`/topics/${topicId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Limits and Continuity", estimated_hours: 3 });

    expect(res.status).toBe(200);
    expect(res.body.topic.name).toBe("Limits and Continuity");
    expect(res.body.topic.estimated_hours).toBe(3);
  });

  test("returns 404 for an id that matches nothing", async () => {
    const res = await request(app)
      .patch(`/topics/${NIL_ID}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Anything", estimated_hours: 1 });

    expect(res.status).toBe(404);
  });
});

describe("PATCH /topics/:id/archived", () => {
  test("archives a topic", async () => {
    const res = await request(app)
      .patch(`/topics/${topicId}/archived`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_archived: true });

    expect(res.status).toBe(200);
    expect(res.body.topic.is_archived).toBe(true);
  });

  test("rejects a value that isn't a boolean", async () => {
    const res = await request(app)
      .patch(`/topics/${topicId}/archived`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_archived: "yes" });

    expect(res.status).toBe(422);
  });
});
