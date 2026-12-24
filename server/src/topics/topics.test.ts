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
    expect(res.body.topic.study_url).toBeNull();

    topicId = res.body.topic.id;
  });

  test("rejects a duplicate name in the same subject", async () => {
    const res = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${token}`)
      .send({ subject_id: subjectId, name: "Limits", estimated_hours: 1 });

    expect(res.status).toBe(409);
  });

  test("saves an optional link, and rejects a bad one", async () => {
    const add = (study_url: unknown) =>
      request(app)
        .post("/topics")
        .set("Authorization", `Bearer ${token}`)
        .send({ subject_id: subjectId, name: "Series", estimated_hours: 1, study_url });

    expect((await add("javascript:alert(1)")).status).toBe(422);

    const res = await add("https://example.com/series");
    expect(res.status).toBe(201);
    expect(res.body.topic.study_url).toBe("https://example.com/series");

    await pool.query("DELETE FROM topics WHERE id = $1", [res.body.topic.id]);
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

describe("PATCH /topics/:id/study-url", () => {
  function setStudyUrl(id: string, body: object) {
    return request(app)
      .patch(`/topics/${id}/study-url`)
      .set("Authorization", `Bearer ${token}`)
      .send(body);
  }

  test("sets and clears the link", async () => {
    const set = await setStudyUrl(topicId, { study_url: " https://example.com/notes " });
    expect(set.status).toBe(200);
    expect(set.body.topic.study_url).toBe("https://example.com/notes");

    const cleared = await setStudyUrl(topicId, { study_url: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.topic.study_url).toBeNull();
  });

  test("rejects a missing or unsafe link and keeps the saved one", async () => {
    await setStudyUrl(topicId, { study_url: "https://example.com/notes" });

    for (const body of [{}, { study_url: "" }, { study_url: "javascript:alert(1)" }]) {
      expect((await setStudyUrl(topicId, body)).status).toBe(422);
    }

    const res = await request(app)
      .get(`/topics?subjectId=${subjectId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.body.topics[0].study_url).toBe("https://example.com/notes");
  });

  test("returns 404 for an id that isn't a topic", async () => {
    for (const id of [NIL_ID, "not-a-uuid"]) {
      expect((await setStudyUrl(id, { study_url: null })).status).toBe(404);
    }
  });

  // needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
  test.skipIf(!process.env.TEST_USER2_EMAIL)("returns 404 for another user's topic", async () => {
    const other = await getTestToken(2);
    const res = await request(app)
      .patch(`/topics/${topicId}/study-url`)
      .set("Authorization", `Bearer ${other.token}`)
      .send({ study_url: null });

    expect(res.status).toBe(404);
  });
});

describe("PATCH /topics/:id/next-note", () => {
  function setNote(id: string, body: object, as = token) {
    return request(app)
      .patch(`/topics/${id}/next-note`)
      .set("Authorization", `Bearer ${as}`)
      .send(body);
  }

  async function savedNote() {
    const { rows } = await pool.query(
      "SELECT next_note, next_note_at FROM topics WHERE id = $1",
      [topicId],
    );
    return rows[0];
  }

  test("sets and clears the note", async () => {
    const set = await setNote(topicId, { next_note: "  Start at exercise 4  " });
    expect(set.status).toBe(200);
    expect(set.body.note.next_note).toBe("Start at exercise 4");
    expect(Number.isNaN(Date.parse(set.body.note.next_note_at))).toBe(false);

    for (const next_note of [null, "   "]) {
      const cleared = await setNote(topicId, { next_note });
      expect(cleared.status).toBe(200);
      expect(cleared.body).toEqual({ note: { next_note: null, next_note_at: null } });
    }
  });

  test("rejects a missing or too long note and keeps the saved one", async () => {
    expect((await setNote(topicId, { next_note: "a".repeat(200) })).status).toBe(200);

    for (const body of [{}, { next_note: "a".repeat(201) }, { next_note: 4 }]) {
      expect((await setNote(topicId, body)).status).toBe(422);
    }

    expect((await savedNote()).next_note).toBe("a".repeat(200));
  });

  test("returns 404 for an id that isn't a topic", async () => {
    for (const id of [NIL_ID, "not-a-uuid"]) {
      expect((await setNote(id, { next_note: "Anything" })).status).toBe(404);
    }
  });

  // needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
  test.skipIf(!process.env.TEST_USER2_EMAIL)("returns 404 for another user's topic", async () => {
    const before = await savedNote();
    const other = await getTestToken(2);

    const res = await setNote(topicId, { next_note: "Not yours" }, other.token);

    expect(res.status).toBe(404);
    expect(await savedNote()).toEqual(before);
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
