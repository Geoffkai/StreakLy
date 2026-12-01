import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

type TrendSubject = {
  subject_id: string;
  subject_name: string;
  topics: { topic_id: string; created_at: string; actual_seconds: number }[];
};

let token: string;
let userId: string;
let subjectAId: string; //studied: first, archived and last topics; one unstarted topic
let subjectBId: string; //studied, sorts after A by name
let archivedSubjectId: string; //studied, then the whole subject archived
let unstudiedSubjectId: string; //has a topic, never studied
let firstId: string; //2h estimate, 90 + 60 min studied
let archivedTopicId: string; //1.5h estimate, 30 min studied, then archived
let unstartedId: string; //3h estimate, never studied
let lastId: string; //1.25h estimate, 45 min studied
let bTopicId: string;
let archivedSubjectTopicId: string;

// 2021-10 is reserved for this file
function sessionOn(topicId: string, day: string, minutes: number, as = token) {
  const start = new Date(`${day}T09:00:00.000Z`);
  const end = new Date(start.getTime() + minutes * 60 * 1000);
  return request(app)
    .post("/sessions")
    .set("Authorization", `Bearer ${as}`)
    .send({
      topic_id: topicId,
      started_at: start.toISOString(),
      ended_at: end.toISOString(),
      local_date: day,
    });
}

async function postSubject(name: string, as = token) {
  const res = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${as}`)
    .send({ name });
  return res.body.subject.id as string;
}

async function postTopic(subjectId: string, name: string, hours: number, as = token) {
  const res = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${as}`)
    .send({ subject_id: subjectId, name, estimated_hours: hours });
  return res.body.topic.id as string;
}

function getTrend() {
  return request(app)
    .get("/reports/estimation-trend")
    .set("Authorization", `Bearer ${token}`);
}

// the seeded demo subjects show up too, so look only at this file's subjects by id
function findSubject(res: request.Response, id: string): TrendSubject | undefined {
  return res.body.subjects.find((s: TrendSubject) => s.subject_id === id);
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  subjectAId = await postSubject("Trend Test A");
  subjectBId = await postSubject("Trend Test B");
  archivedSubjectId = await postSubject("Trend Test Archived Subject");
  unstudiedSubjectId = await postSubject("Trend Test Unstudied");

  //awaited one by one so created_at follows this order
  firstId = await postTopic(subjectAId, "Trend First", 2);
  archivedTopicId = await postTopic(subjectAId, "Trend Archived Topic", 1.5);
  unstartedId = await postTopic(subjectAId, "Trend Unstarted", 3);
  lastId = await postTopic(subjectAId, "Trend Last", 1.25);
  bTopicId = await postTopic(subjectBId, "Trend B Topic", 1);
  archivedSubjectTopicId = await postTopic(
    archivedSubjectId,
    "Trend Hidden Topic",
    1,
  );
  await postTopic(unstudiedSubjectId, "Trend Never Studied", 1);

  const created = await Promise.all([
    sessionOn(firstId, "2021-10-01", 90),
    sessionOn(firstId, "2021-10-02", 60),
    sessionOn(archivedTopicId, "2021-10-03", 30),
    sessionOn(lastId, "2021-10-04", 45),
    sessionOn(bTopicId, "2021-10-05", 20),
    sessionOn(archivedSubjectTopicId, "2021-10-06", 10),
  ]);
  for (const res of created) {
    expect(res.status).toBe(201);
  }

  const archiveTopic = await request(app)
    .patch(`/topics/${archivedTopicId}/archived`)
    .set("Authorization", `Bearer ${token}`)
    .send({ is_archived: true });
  expect(archiveTopic.status).toBe(200);

  const archiveSubject = await request(app)
    .patch(`/subjects/${archivedSubjectId}/archived`)
    .set("Authorization", `Bearer ${token}`)
    .send({ is_archived: true });
  expect(archiveSubject.status).toBe(200);
});

afterAll(async () => {
  //deleting the subjects also deletes their topics and sessions (on delete cascade)
  await pool.query(
    "DELETE FROM subjects WHERE id = ANY($1::uuid[]) AND user_id = $2",
    [[subjectAId, subjectBId, archivedSubjectId, unstudiedSubjectId], userId],
  );
  await pool.end();
});

describe("GET /reports/estimation-trend", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/reports/estimation-trend");

    expect(res.status).toBe(401);
  });

  test("returns each subject with exactly the contract's fields", async () => {
    const res = await getTrend();
    const subject = findSubject(res, subjectBId);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.subjects)).toBe(true);
    expect(subject).toEqual({
      subject_id: subjectBId,
      subject_name: "Trend Test B",
      topics: [
        {
          topic_id: bTopicId,
          topic_name: "Trend B Topic",
          created_at: expect.any(String),
          is_archived: false,
          estimated_seconds: 3600,
          actual_seconds: 1200,
        },
      ],
    });
  });

  test("lists studied topics oldest first, including an archived one, with estimate and actual in seconds", async () => {
    const res = await getTrend();

    expect(findSubject(res, subjectAId)).toEqual({
      subject_id: subjectAId,
      subject_name: "Trend Test A",
      topics: [
        {
          topic_id: firstId,
          topic_name: "Trend First",
          created_at: expect.any(String),
          is_archived: false,
          estimated_seconds: 7200,
          actual_seconds: 9000,
        },
        {
          topic_id: archivedTopicId,
          topic_name: "Trend Archived Topic",
          created_at: expect.any(String),
          is_archived: true,
          estimated_seconds: 5400,
          actual_seconds: 1800,
        },
        {
          topic_id: lastId,
          topic_name: "Trend Last",
          created_at: expect.any(String),
          is_archived: false,
          estimated_seconds: 4500,
          actual_seconds: 2700,
        },
      ],
    });
  });

  test("created_at increases along the topic list", async () => {
    const topics = findSubject(await getTrend(), subjectAId)!.topics;
    const times = topics.map((t) => new Date(t.created_at).getTime());

    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  test("leaves out topics that were never studied", async () => {
    const res = await getTrend();
    const topicIds = res.body.subjects.flatMap((s: TrendSubject) =>
      s.topics.map((t) => t.topic_id),
    );

    expect(topicIds).not.toContain(unstartedId);
    for (const s of res.body.subjects as TrendSubject[]) {
      for (const t of s.topics) {
        expect(t.actual_seconds).toBeGreaterThan(0);
      }
    }
  });

  test("leaves out an archived subject even though it was studied", async () => {
    const res = await getTrend();

    expect(findSubject(res, archivedSubjectId)).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(archivedSubjectTopicId);
  });

  test("leaves out a subject with no studied topics", async () => {
    const res = await getTrend();

    expect(findSubject(res, unstudiedSubjectId)).toBeUndefined();
  });

  test("orders subjects by name", async () => {
    const res = await getTrend();
    const ids = res.body.subjects.map((s: TrendSubject) => s.subject_id);

    expect(ids.indexOf(subjectAId)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(subjectAId)).toBeLessThan(ids.indexOf(subjectBId));
  });
});

// needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
describe.skipIf(!process.env.TEST_USER2_EMAIL)("estimation trend between two users", () => {
  let otherId: string;
  let otherSubjectId: string;
  let otherTopicId: string;

  beforeAll(async () => {
    const other = await getTestToken(2);
    otherId = other.userId;
    otherSubjectId = await postSubject("Trend Test Other User", other.token);
    otherTopicId = await postTopic(otherSubjectId, "Trend Other Topic", 1, other.token);
    const created = await sessionOn(otherTopicId, "2021-10-07", 30, other.token);
    expect(created.status).toBe(201);
  });

  afterAll(async () => {
    await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
      otherSubjectId,
      otherId,
    ]);
  });

  test("never shows another user's subjects or topics", async () => {
    const body = JSON.stringify((await getTrend()).body);

    expect(body).not.toContain(otherSubjectId);
    expect(body).not.toContain(otherTopicId);
  });
});
