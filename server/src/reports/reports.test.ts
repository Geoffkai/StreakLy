import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

let token: string;
let userId: string;
let subjectAId: string; //studied in the week of 2020-06-01
let subjectBId: string; //never studied
let archivedId: string; //archived, but studied on 2020-06-03

// 2020-06 is reserved for this file, so these are the user's only sessions that month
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

async function postSubjectWithTopic(name: string) {
  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name });
  const topicRes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({
      subject_id: subjectRes.body.subject.id,
      name: "Week Topic",
      estimated_hours: 1,
    });
  return {
    subjectId: subjectRes.body.subject.id as string,
    topicId: topicRes.body.topic.id as string,
  };
}

function getWeekly(query: string) {
  return request(app)
    .get(`/reports/weekly${query}`)
    .set("Authorization", `Bearer ${token}`);
}

// the user's real active subjects show up with 0 too, so look only at this file's subjects
function mine(res: request.Response) {
  const ids = [subjectAId, subjectBId, archivedId];
  return res.body.report.subjects.filter((s: { subject_id: string }) =>
    ids.includes(s.subject_id),
  );
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const a = await postSubjectWithTopic("Reports Test A");
  const b = await postSubjectWithTopic("Reports Test B");
  const archived = await postSubjectWithTopic("Reports Test Archived");
  subjectAId = a.subjectId;
  subjectBId = b.subjectId;
  archivedId = archived.subjectId;

  const created = await Promise.all([
    sessionOn(a.topicId, "2020-06-01", 60),
    sessionOn(a.topicId, "2020-06-01", 30),
    sessionOn(a.topicId, "2020-06-07", 15),
    sessionOn(a.topicId, "2020-06-08", 10), //one day past the week
    sessionOn(archived.topicId, "2020-06-03", 5),
  ]);
  for (const res of created) {
    expect(res.status).toBe(201);
  }

  const archive = await request(app)
    .patch(`/subjects/${archivedId}/archived`)
    .set("Authorization", `Bearer ${token}`)
    .send({ is_archived: true });
  expect(archive.status).toBe(200);
});

afterAll(async () => {
  //deleting the subjects also deletes their topics and sessions (on delete cascade)
  await pool.query(
    "DELETE FROM subjects WHERE id = ANY($1::uuid[]) AND user_id = $2",
    [[subjectAId, subjectBId, archivedId], userId],
  );
  await pool.end();
});

describe("GET /reports/weekly", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/reports/weekly?from=2020-06-01");

    expect(res.status).toBe(401);
  });

  test("totals the seven days from..from+6, excluding the day after", async () => {
    const res = await getWeekly("?from=2020-06-01");

    expect(res.status).toBe(200);
    expect(res.body.report).toMatchObject({
      from: "2020-06-01",
      to: "2020-06-07",
      total_seconds: 6600,
      days_studied: 3,
      session_count: 4,
    });
  });

  test("lists subjects by seconds, keeping an unstudied one at 0 and an archived one that was studied", async () => {
    const res = await getWeekly("?from=2020-06-01");

    expect(res.status).toBe(200);
    expect(mine(res)).toEqual([
      {
        subject_id: subjectAId,
        subject_name: "Reports Test A",
        total_seconds: 6300,
      },
      {
        subject_id: archivedId,
        subject_name: "Reports Test Archived",
        total_seconds: 300,
      },
      {
        subject_id: subjectBId,
        subject_name: "Reports Test B",
        total_seconds: 0,
      },
    ]);
  });

  test("excludes the day before from", async () => {
    const res = await getWeekly("?from=2020-06-02");

    expect(res.status).toBe(200);
    expect(res.body.report).toMatchObject({
      from: "2020-06-02",
      to: "2020-06-08",
      total_seconds: 1800,
      days_studied: 3,
      session_count: 3,
    });
  });

  test("drops an archived subject with no seconds that week", async () => {
    const res = await getWeekly("?from=2020-06-08");

    expect(res.status).toBe(200);
    expect(res.body.report).toMatchObject({
      total_seconds: 600,
      days_studied: 1,
      session_count: 1,
    });
    expect(mine(res)).toEqual([
      {
        subject_id: subjectAId,
        subject_name: "Reports Test A",
        total_seconds: 600,
      },
      {
        subject_id: subjectBId,
        subject_name: "Reports Test B",
        total_seconds: 0,
      },
    ]);
  });

  test("ends the week in the next month when it crosses one", async () => {
    const res = await getWeekly("?from=2020-06-28");

    expect(res.status).toBe(200);
    expect(res.body.report.to).toBe("2020-07-04");
  });

  test("requires from", async () => {
    const res = await getWeekly("");

    expect(res.status).toBe(422);
  });

  test("rejects a from that doesn't exist on the calendar", async () => {
    const res = await getWeekly("?from=2020-06-31");

    expect(res.status).toBe(422);
  });

  test("rejects a from that isn't YYYY-MM-DD", async () => {
    const res = await getWeekly("?from=June");

    expect(res.status).toBe(422);
  });
});
