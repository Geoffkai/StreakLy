import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

let token: string;
let userId: string;
let subjectId: string;
let topicId: string;
let earlySessionId: string; //2021-01-05, created by the first POST test
let lateSessionId: string; //2021-01-20, created by the second POST test

const early = {
  started_at: "2021-01-05T09:00:00.000Z",
  ended_at: "2021-01-05T10:00:00.000Z",
  local_date: "2021-01-05",
};

const late = {
  started_at: "2021-01-20T09:00:00.000Z",
  ended_at: "2021-01-20T09:30:00.000Z",
  local_date: "2021-01-20",
};

function postSession(body: object) {
  return request(app)
    .post("/sessions")
    .set("Authorization", `Bearer ${token}`)
    .send(body);
}

function getSessions(query: string) {
  return request(app)
    .get(`/sessions${query}`)
    .set("Authorization", `Bearer ${token}`);
}

function ids(res: request.Response): string[] {
  return res.body.sessions.map((s: { id: string }) => s.id);
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Sessions Test Subject" });
  subjectId = subjectRes.body.subject.id;

  const topicRes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({ subject_id: subjectId, name: "Recursion", estimated_hours: 2 });
  topicId = topicRes.body.topic.id;
});

afterAll(async () => {
  //deleting the subject also deletes its topics and their sessions (on delete cascade)
  await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
    subjectId,
    userId,
  ]);
  await pool.end();
});

describe("POST /sessions", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .post("/sessions")
      .send({ topic_id: topicId, ...early });

    expect(res.status).toBe(401);
  });

  test("creates a session with a server-computed duration, ignoring the client's", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      duration_seconds: 99999,
    });

    expect(res.status).toBe(201);
    expect(res.body.session.duration_seconds).toBe(3600);
    expect(res.body.session.topic_id).toBe(topicId);
    expect(res.body.session.local_date).toBe("2021-01-05");

    earlySessionId = res.body.session.id;
  });

  test("defaults is_shared to false when it isn't sent", async () => {
    const res = await postSession({ topic_id: topicId, ...late });

    expect(res.status).toBe(201);
    expect(res.body.session.is_shared).toBe(false);
    expect(res.body.session.duration_seconds).toBe(1800);

    lateSessionId = res.body.session.id;
  });

  test("rejects a session that ends when it starts", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      ended_at: early.started_at,
    });

    expect(res.status).toBe(422);
  });

  test("rejects a session that ends before it starts", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      ended_at: "2021-01-05T08:00:00.000Z",
    });

    expect(res.status).toBe(422);
  });

  test("rejects a session that ends in the future", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      ended_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });

    expect(res.status).toBe(422);
  });

  test("rejects a session longer than a day", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      started_at: "1900-01-01T09:00:00.000Z",
    });

    expect(res.status).toBe(422);
  });

  test("rejects a local_date far from the start time", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      local_date: "2099-01-01",
    });

    expect(res.status).toBe(422);
  });

  test("rejects a malformed local_date", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      local_date: "2021-1-5",
    });

    expect(res.status).toBe(422);
  });

  test("rejects a local_date that doesn't exist on the calendar", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      local_date: "2021-02-30",
    });

    expect(res.status).toBe(422);
  });

  test("rejects a started_at that isn't a date", async () => {
    const res = await postSession({
      topic_id: topicId,
      ...early,
      started_at: "yesterday morning",
    });

    expect(res.status).toBe(422);
  });

  test("returns 404 when the topic doesn't exist or isn't yours", async () => {
    const res = await postSession({ topic_id: NIL_ID, ...early });

    expect(res.status).toBe(404);
  });

  test("returns 404 when topic_id isn't a uuid", async () => {
    const res = await postSession({ topic_id: "not-a-uuid", ...early });

    expect(res.status).toBe(404);
  });
});

describe("GET /sessions", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/sessions");

    expect(res.status).toBe(401);
  });

  test("lists the subject's sessions with topic and subject names, newest first", async () => {
    const res = await getSessions(`?subjectId=${subjectId}`);

    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([lateSessionId, earlySessionId]);
    expect(res.body.sessions[0]).toMatchObject({
      topic_name: "Recursion",
      subject_id: subjectId,
      subject_name: "Sessions Test Subject",
    });
  });

  test("returns nothing for a subjectId that matches nothing", async () => {
    const res = await getSessions(`?subjectId=${NIL_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.sessions).toEqual([]);
  });

  test("from keeps only sessions on or after that day", async () => {
    const res = await getSessions(`?subjectId=${subjectId}&from=2021-01-20`);

    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([lateSessionId]);
  });

  test("to keeps only sessions on or before that day", async () => {
    const res = await getSessions(`?subjectId=${subjectId}&to=2021-01-05`);

    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([earlySessionId]);
  });

  test("from and to together cover the whole of January", async () => {
    const res = await getSessions("?from=2021-01-01&to=2021-01-31");

    expect(res.status).toBe(200);
    expect(ids(res)).toEqual(
      expect.arrayContaining([earlySessionId, lateSessionId]),
    );
  });

  test("rejects a from that isn't YYYY-MM-DD", async () => {
    const res = await getSessions("?from=2021-13-01");

    expect(res.status).toBe(422);
  });

  test("rejects a to that isn't YYYY-MM-DD", async () => {
    const res = await getSessions("?to=January");

    expect(res.status).toBe(422);
  });
});

describe("PATCH /sessions/:id/shared", () => {
  test("shares a session", async () => {
    const res = await request(app)
      .patch(`/sessions/${earlySessionId}/shared`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_shared: true });

    expect(res.status).toBe(200);
    expect(res.body.session.is_shared).toBe(true);
  });

  test("unshares a session", async () => {
    const res = await request(app)
      .patch(`/sessions/${earlySessionId}/shared`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_shared: false });

    expect(res.status).toBe(200);
    expect(res.body.session.is_shared).toBe(false);
  });

  test("rejects a value that isn't a boolean", async () => {
    const res = await request(app)
      .patch(`/sessions/${earlySessionId}/shared`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_shared: "true" });

    expect(res.status).toBe(422);
  });

  test("returns 404 for an id that matches nothing", async () => {
    const res = await request(app)
      .patch(`/sessions/${NIL_ID}/shared`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_shared: true });

    expect(res.status).toBe(404);
  });
});

// the early session is 3600 seconds long when these start
describe("PATCH /sessions/:id/duration", () => {
  function setDuration(id: string, duration_seconds: unknown, bearer = token) {
    return request(app)
      .patch(`/sessions/${id}/duration`)
      .set("Authorization", `Bearer ${bearer}`)
      .send({ duration_seconds });
  }

  test("rejects anything but a whole number from 60 seconds to a day", async () => {
    for (const value of [undefined, null, "1800", 59, 0, -60, 90.5, 86_401, 1e12]) {
      expect((await setDuration(earlySessionId, value)).status).toBe(422);
    }
  });

  test("rejects a longer duration", async () => {
    expect((await setDuration(earlySessionId, 3601)).status).toBe(422);
  });

  test("shortens a session by moving its end, not its start or day", async () => {
    const res = await setDuration(earlySessionId, 1800);

    expect(res.status).toBe(200);
    expect(res.body.session).toMatchObject({
      id: earlySessionId,
      duration_seconds: 1800,
      started_at: early.started_at,
      ended_at: "2021-01-05T09:30:00.000Z",
      local_date: early.local_date,
    });
    expect(res.body.session).toHaveProperty("proof_url", null);
  });

  test("accepts the same duration twice, but never a longer one again", async () => {
    expect((await setDuration(earlySessionId, 1800)).status).toBe(200);
    expect((await setDuration(earlySessionId, 3600)).status).toBe(422);
  });

  test("keeps the exact end when a rounded-up duration is sent back unchanged", async () => {
    const created = await postSession({
      topic_id: topicId,
      ...early,
      ended_at: "2021-01-05T09:01:29.600Z",
    });
    expect(created.body.session.duration_seconds).toBe(90);

    const res = await setDuration(created.body.session.id, 90);
    expect(res.status).toBe(200);
    expect(res.body.session.ended_at).toBe("2021-01-05T09:01:29.600Z");
  });

  test("returns 404 for an id that isn't a session", async () => {
    for (const id of [NIL_ID, "not-a-uuid"]) {
      expect((await setDuration(id, 60)).status).toBe(404);
    }
  });

  // needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
  test.skipIf(!process.env.TEST_USER2_EMAIL)("returns 404 for another user's session", async () => {
    const other = await getTestToken(2);

    expect((await setDuration(earlySessionId, 60, other.token)).status).toBe(404);
  });
});

describe("DELETE /sessions/:id", () => {
  test("deletes a session, then 404s when it's deleted again", async () => {
    const first = await request(app)
      .delete(`/sessions/${lateSessionId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(first.status).toBe(204);

    const second = await request(app)
      .delete(`/sessions/${lateSessionId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(second.status).toBe(404);
  });
});
