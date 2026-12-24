import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";
import { findCurrentStreaks } from "./progress.model";

let token: string;
let userId: string;
let subjectId: string;
let archivedSubjectId: string; //archived in its own test, its topic must vanish
let algebraId: string; //studied on runs 03-02..03-03 and 03-20
let calculusId: string; //studied on run 03-10..03-12
let statisticsId: string; //never studied

// 2020-03 is reserved for this file, so these are the user's only sessions up to then
// runs: 03-02..03-03 (2 days), 03-10..03-12 (3 days), 03-20 (1 day)
function sessionOn(topicId: string, day: string, minutes: number) {
  const start = new Date(`${day}T09:00:00.000Z`);
  const end = new Date(start.getTime() + minutes * 60 * 1000);
  return request(app)
    .post("/sessions")
    .set("Authorization", `Bearer ${token}`)
    .send({
      topic_id: topicId,
      started_at: start.toISOString(),
      ended_at: end.toISOString(),
      local_date: day,
    });
}

function postTopic(subject: string, name: string, hours: number) {
  return request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({ subject_id: subject, name, estimated_hours: hours });
}

function get(path: string) {
  return request(app).get(path).set("Authorization", `Bearer ${token}`);
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Progress Test Subject" });
  subjectId = subjectRes.body.subject.id;

  const archivedRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Progress Test Archived Subject" });
  archivedSubjectId = archivedRes.body.subject.id;

  algebraId = (await postTopic(subjectId, "Algebra", 4)).body.topic.id;
  calculusId = (await postTopic(subjectId, "Calculus", 2.5)).body.topic.id;
  statisticsId = (await postTopic(subjectId, "Statistics", 1)).body.topic.id;
  await postTopic(archivedSubjectId, "Geometry", 1);

  const created = await Promise.all([
    sessionOn(algebraId, "2020-03-02", 60),
    sessionOn(algebraId, "2020-03-03", 30),
    sessionOn(algebraId, "2020-03-03", 15), //same day twice, must count once
    sessionOn(calculusId, "2020-03-10", 20),
    sessionOn(calculusId, "2020-03-11", 40),
    sessionOn(calculusId, "2020-03-12", 10),
    sessionOn(algebraId, "2020-03-20", 5),
  ]);
  for (const res of created) {
    expect(res.status).toBe(201);
  }
});

afterAll(async () => {
  //deleting the subjects also deletes their topics and sessions (on delete cascade)
  await pool.query(
    "DELETE FROM subjects WHERE id = ANY($1::uuid[]) AND user_id = $2",
    [[subjectId, archivedSubjectId], userId],
  );
  await pool.end();
});

describe("GET /progress/streak", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/progress/streak?today=2020-03-12");

    expect(res.status).toBe(401);
  });

  test("counts a run that ends today", async () => {
    const res = await get("/progress/streak?today=2020-03-12");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 3,
      longest: 3,
      studied_today: true,
      spare_days: [],
    });
  });

  test("keeps a run that ended yesterday alive", async () => {
    const res = await get("/progress/streak?today=2020-03-13");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 3,
      longest: 3,
      studied_today: false,
      spare_days: [],
    });
  });

  test("carries yesterday as the spare day while today is open", async () => {
    const res = await get("/progress/streak?today=2020-03-14");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 3,
      longest: 3,
      studied_today: false,
      spare_days: ["2020-03-13"],
    });
  });

  test("breaks the streak after two missed days in a row", async () => {
    const res = await get("/progress/streak?today=2020-03-15");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 0,
      longest: 3,
      studied_today: false,
      spare_days: [],
    });
  });

  test("current is the latest run while longest is the bigger earlier one", async () => {
    const res = await get("/progress/streak?today=2020-03-20");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 1,
      longest: 3,
      studied_today: true,
      spare_days: [],
    });
  });

  test("counts two sessions on the same day as one day", async () => {
    const res = await get("/progress/streak?today=2020-03-03");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 2,
      longest: 2,
      studied_today: true,
      spare_days: [],
    });
  });

  test("ignores sessions after today", async () => {
    const res = await get("/progress/streak?today=2020-03-02");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 1,
      longest: 1,
      studied_today: true,
      spare_days: [],
    });
  });

  test("returns zeros before any session exists", async () => {
    const res = await get("/progress/streak?today=2020-03-01");

    expect(res.status).toBe(200);
    expect(res.body.streak).toEqual({
      current: 0,
      longest: 0,
      studied_today: false,
      spare_days: [],
    });
  });

  test("requires today", async () => {
    const res = await get("/progress/streak");

    expect(res.status).toBe(422);
  });

  test("rejects a today that doesn't exist on the calendar", async () => {
    const res = await get("/progress/streak?today=2020-02-30");

    expect(res.status).toBe(422);
  });

  test("rejects a today that isn't YYYY-MM-DD", async () => {
    const res = await get("/progress/streak?today=2020-3-12");

    expect(res.status).toBe(422);
  });
});

// the friends' streak behind GET /feed and GET /friends; those routes only take a current today,
// so the exact values are checked here against this file's reserved 2020-03 days
describe("findCurrentStreaks", () => {
  test("counts a run that ends today, unshared sessions included", async () => {
    const streaks = await findCurrentStreaks([userId], "2020-03-12");

    expect(streaks.get(userId)).toBe(3);
  });

  test("ignores days after the given today", async () => {
    const streaks = await findCurrentStreaks([userId], "2020-03-11");

    expect(streaks.get(userId)).toBe(2);
  });

  test("keeps the run alive through one missed day, then leaves the user out", async () => {
    const oneMissed = await findCurrentStreaks([userId], "2020-03-14");
    const twoMissed = await findCurrentStreaks([userId], "2020-03-15");

    expect(oneMissed.get(userId)).toBe(3);
    //no entry means 0: the controllers fall back with ?? 0
    expect(twoMissed.has(userId)).toBe(false);
  });

  test("returns only the ids asked for", async () => {
    const NIL_ID = "00000000-0000-0000-0000-000000000000";
    const streaks = await findCurrentStreaks([NIL_ID], "2020-03-12");

    expect(streaks.size).toBe(0);
  });

  // needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
  describe.skipIf(!process.env.TEST_USER2_EMAIL)("with two users", () => {
    let otherId: string;
    let otherSubjectId: string; //the other user's only 2020-03 day: 03-11

    beforeAll(async () => {
      const other = await getTestToken(2);
      otherId = other.userId;

      const subject = await request(app)
        .post("/subjects")
        .set("Authorization", `Bearer ${other.token}`)
        .send({ name: "Progress Test Other Subject" });
      otherSubjectId = subject.body.subject.id;
      const topic = await request(app)
        .post("/topics")
        .set("Authorization", `Bearer ${other.token}`)
        .send({ subject_id: otherSubjectId, name: "Other Topic", estimated_hours: 1 });
      const session = await request(app)
        .post("/sessions")
        .set("Authorization", `Bearer ${other.token}`)
        .send({
          topic_id: topic.body.topic.id,
          started_at: "2020-03-11T09:00:00.000Z",
          ended_at: "2020-03-11T10:00:00.000Z",
          local_date: "2020-03-11",
        });
      expect(session.status).toBe(201);
    });

    afterAll(async () => {
      await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
        otherSubjectId,
        otherId,
      ]);
    });

    test("counts each user's own run in one call", async () => {
      const streaks = await findCurrentStreaks([userId, otherId], "2020-03-12");

      expect(streaks.get(userId)).toBe(3);
      expect(streaks.get(otherId)).toBe(1);
    });
  });
});

describe("GET /progress/calendar", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get(
      "/progress/calendar?from=2020-03-01&to=2020-03-31",
    );

    expect(res.status).toBe(401);
  });

  test("lists only studied days, ascending, with same-day seconds summed", async () => {
    const res = await get("/progress/calendar?from=2020-03-01&to=2020-03-31");

    expect(res.status).toBe(200);
    expect(res.body.days).toEqual([
      { date: "2020-03-02", total_seconds: 3600 },
      { date: "2020-03-03", total_seconds: 2700 },
      { date: "2020-03-10", total_seconds: 1200 },
      { date: "2020-03-11", total_seconds: 2400 },
      { date: "2020-03-12", total_seconds: 600 },
      { date: "2020-03-20", total_seconds: 300 },
    ]);
  });

  test("includes both from and to", async () => {
    const res = await get("/progress/calendar?from=2020-03-03&to=2020-03-10");

    expect(res.status).toBe(200);
    expect(res.body.days).toEqual([
      { date: "2020-03-03", total_seconds: 2700 },
      { date: "2020-03-10", total_seconds: 1200 },
    ]);
  });

  test("returns a single day when from equals to", async () => {
    const res = await get("/progress/calendar?from=2020-03-11&to=2020-03-11");

    expect(res.status).toBe(200);
    expect(res.body.days).toEqual([
      { date: "2020-03-11", total_seconds: 2400 },
    ]);
  });

  test("accepts a span of exactly 366 days", async () => {
    const res = await get("/progress/calendar?from=2020-01-01&to=2020-12-31");

    expect(res.status).toBe(200);
  });

  test("rejects a span of 367 days", async () => {
    const res = await get("/progress/calendar?from=2020-01-01&to=2021-01-01");

    expect(res.status).toBe(422);
  });

  test("rejects from after to", async () => {
    const res = await get("/progress/calendar?from=2020-03-31&to=2020-03-01");

    expect(res.status).toBe(422);
  });

  test("rejects a missing to", async () => {
    const res = await get("/progress/calendar?from=2020-03-01");

    expect(res.status).toBe(422);
  });

  test("rejects a from that doesn't exist on the calendar", async () => {
    const res = await get("/progress/calendar?from=2020-02-30&to=2020-03-31");

    expect(res.status).toBe(422);
  });
});

describe("GET /progress/topics", () => {
  // the user's real topics show up too, so look only at this file's subject
  function mine(res: request.Response) {
    return res.body.topics.filter(
      (t: { subject_id: string }) => t.subject_id === subjectId,
    );
  }

  function hasSubject(res: request.Response, id: string) {
    return res.body.topics.some(
      (t: { subject_id: string }) => t.subject_id === id,
    );
  }

  test("rejects a request without a token", async () => {
    const res = await request(app).get("/progress/topics");

    expect(res.status).toBe(401);
  });

  test("sums each topic's sessions, 0 for an unstudied one, ordered by subject then topic", async () => {
    const link = await request(app)
      .patch(`/topics/${algebraId}/study-url`)
      .set("Authorization", `Bearer ${token}`)
      .send({ study_url: "https://example.com/algebra" });
    expect(link.status).toBe(200);

    const res = await get("/progress/topics");

    expect(res.status).toBe(200);
    expect(mine(res)).toEqual([
      {
        topic_id: algebraId,
        topic_name: "Algebra",
        subject_id: subjectId,
        subject_name: "Progress Test Subject",
        estimated_hours: 4,
        actual_seconds: 6600,
        units: null,
        exam_date: null,
        last_studied: "2020-03-20",
        study_url: "https://example.com/algebra",
        next_note: null,
        next_note_at: null,
      },
      {
        topic_id: calculusId,
        topic_name: "Calculus",
        subject_id: subjectId,
        subject_name: "Progress Test Subject",
        estimated_hours: 2.5,
        actual_seconds: 4200,
        units: null,
        exam_date: null,
        last_studied: "2020-03-12",
        study_url: null,
        next_note: null,
        next_note_at: null,
      },
      {
        topic_id: statisticsId,
        topic_name: "Statistics",
        subject_id: subjectId,
        subject_name: "Progress Test Subject",
        estimated_hours: 1,
        actual_seconds: 0,
        units: null,
        exam_date: null,
        last_studied: null,
        study_url: null,
        next_note: null,
        next_note_at: null,
      },
    ]);
  });

  test("hides topics of an archived subject", async () => {
    expect(hasSubject(await get("/progress/topics"), archivedSubjectId)).toBe(
      true,
    );

    const archive = await request(app)
      .patch(`/subjects/${archivedSubjectId}/archived`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_archived: true });
    expect(archive.status).toBe(200);

    const res = await get("/progress/topics");

    expect(res.status).toBe(200);
    expect(hasSubject(res, archivedSubjectId)).toBe(false);
  });

  test("hides an archived topic", async () => {
    const archive = await request(app)
      .patch(`/topics/${calculusId}/archived`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_archived: true });
    expect(archive.status).toBe(200);

    const res = await get("/progress/topics");

    expect(res.status).toBe(200);
    expect(mine(res).map((t: { topic_id: string }) => t.topic_id)).toEqual([
      algebraId,
      statisticsId,
    ]);
  });
});

// these sessions are dated now (the note is too), far from the reserved 2020-03 days
describe("GET /progress/topics next note", () => {
  const HOUR = 60 * 60 * 1000;
  let topicId: string;

  beforeAll(async () => {
    topicId = (await postTopic(subjectId, "Notes", 1)).body.topic.id;
  });

  async function setNote() {
    const res = await request(app)
      .patch(`/topics/${topicId}/next-note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ next_note: "Redo number 3" });
    expect(res.status).toBe(200);
    return res.body.note;
  }

  async function shownNote() {
    const res = await get("/progress/topics");
    const topic = res.body.topics.find((t: { topic_id: string }) => t.topic_id === topicId);
    return { next_note: topic.next_note, next_note_at: topic.next_note_at };
  }

  // a ten minute session that started this long ago
  async function studied(msAgo: number) {
    const start = new Date(Date.now() - msAgo);
    const res = await request(app)
      .post("/sessions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        topic_id: topicId,
        started_at: start.toISOString(),
        ended_at: new Date(start.getTime() + 10 * 60 * 1000).toISOString(),
        local_date: start.toISOString().slice(0, 10),
      });
    expect(res.status).toBe(201);
    return res.body.session.id as string;
  }

  // backdates the note, so a session can start after it without being in the future
  async function noteWrittenAnHourAgo() {
    await setNote();
    await pool.query("UPDATE topics SET next_note_at = $2 WHERE id = $1", [
      topicId,
      new Date(Date.now() - HOUR),
    ]);
  }

  test("stays when a session logged afterwards had started before it", async () => {
    await noteWrittenAnHourAgo();
    await studied(2 * HOUR);

    expect((await shownNote()).next_note).toBe("Redo number 3");
  });

  test("hides after a later session, and comes back when that session is deleted", async () => {
    await noteWrittenAnHourAgo();
    const later = await studied(HOUR / 2);

    expect(await shownNote()).toEqual({ next_note: null, next_note_at: null });

    const removed = await request(app)
      .delete(`/sessions/${later}`)
      .set("Authorization", `Bearer ${token}`);
    expect(removed.status).toBe(204);
    expect((await shownNote()).next_note).toBe("Redo number 3");
  });

  // what a device clock running ahead of the server leaves behind
  test("shows a new note even when a session is dated after the server's now", async () => {
    const id = await studied(HOUR);
    // both ends move: the table requires ended_at > started_at
    await pool.query(
      "UPDATE study_sessions SET started_at = $2, ended_at = $3 WHERE id = $1",
      [id, new Date(Date.now() + HOUR), new Date(Date.now() + 2 * HOUR)],
    );

    const note = await setNote();

    expect(await shownNote()).toEqual(note);
  });
});
