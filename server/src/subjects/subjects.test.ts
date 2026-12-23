import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

let token: string;
let userId: string;

// import matches by name, so invented names keep it away from the user's real subjects
const RUN = Date.now();
const EXISTING = `Import Test Existing ${RUN}`;
const NEW = `Import Test New ${RUN}`;

beforeAll(async () => {
  ({ token, userId } = await getTestToken());
});

afterAll(async () => {
  // only this run's own names: deleting every subject wiped the demo seed (D26)
  await pool.query(
    "DELETE FROM subjects WHERE user_id = $1 AND name = ANY($2::text[])",
    [userId, [EXISTING, NEW]],
  );
  await pool.end(); //close DB connections so Vitest can exit
});

function importAs(bearer: string, subjects: unknown) {
  return request(app)
    .post("/subjects/import")
    .set("Authorization", `Bearer ${bearer}`)
    .send({ subjects });
}

function setExamDate(bearer: string, id: string, body: object) {
  return request(app)
    .patch(`/subjects/${id}/exam-date`)
    .set("Authorization", `Bearer ${bearer}`)
    .send(body);
}

async function findByName(bearer: string, name: string) {
  const res = await request(app)
    .get("/subjects")
    .set("Authorization", `Bearer ${bearer}`);
  return res.body.subjects.find((s: { name: string }) => s.name === name);
}

describe("GET /subjects", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/subjects");

    expect(res.status).toBe(401);
  });

  test("returns the user's as an array", async () => {
    const res = await request(app)
      .get("/subjects")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.subjects)).toBe(true);
  });
});

describe("POST /subjects/import", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .post("/subjects/import")
      .send({ subjects: [{ name: NEW }] });

    expect(res.status).toBe(401);
  });

  test("rejects an empty or bad list", async () => {
    for (const subjects of [undefined, [], [{ name: NEW, units: 0 }]]) {
      expect((await importAs(token, subjects)).status).toBe(422);
    }
  });

  test("updates a name it already has, ignoring case, and adds the rest", async () => {
    const created = await request(app)
      .post("/subjects")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: EXISTING });
    await request(app)
      .patch(`/subjects/${created.body.subject.id}/archived`)
      .set("Authorization", `Bearer ${token}`)
      .send({ is_archived: true });

    const res = await importAs(token, [
      { name: EXISTING.toLowerCase(), units: 3 },
      { name: NEW, units: null },
    ]);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ created: 1, updated: 1 });
    expect(await findByName(token, EXISTING)).toMatchObject({
      id: created.body.subject.id,
      units: 3,
      is_archived: false,
    });
    expect(await findByName(token, NEW)).toMatchObject({ units: null });
  });

  test("keeps the old units when the new ones are missing", async () => {
    await importAs(token, [{ name: EXISTING, units: 3 }]);

    const res = await importAs(token, [{ name: EXISTING }]);

    expect(res.body).toEqual({ created: 0, updated: 1 });
    expect(await findByName(token, EXISTING)).toMatchObject({ units: 3 });
  });
});

describe("PATCH /subjects/:id/exam-date", () => {
  beforeAll(async () => {
    await importAs(token, [{ name: NEW }]);
  });

  test("sets and clears the date", async () => {
    const { id } = await findByName(token, NEW);

    const set = await setExamDate(token, id, { exam_date: "2027-03-15" });
    expect(set.status).toBe(200);
    expect(set.body.subject.exam_date).toBe("2027-03-15");

    const cleared = await setExamDate(token, id, { exam_date: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.subject.exam_date).toBeNull();
  });

  test("rejects a missing or impossible date", async () => {
    const { id } = await findByName(token, NEW);

    for (const body of [{}, { exam_date: "2027-02-30" }, { exam_date: "" }]) {
      expect((await setExamDate(token, id, body)).status).toBe(422);
    }
  });

  test("returns 404 for an id that isn't a subject", async () => {
    for (const id of ["abc", "00000000-0000-0000-0000-000000000000"]) {
      const res = await setExamDate(token, id, { exam_date: null });
      expect(res.status).toBe(404);
    }
  });
});

// needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env.test
describe.skipIf(!process.env.TEST_USER2_EMAIL)("another user's subject", () => {
  let other: { token: string; userId: string };

  beforeAll(async () => {
    other = await getTestToken(2);
    await importAs(other.token, [{ name: NEW, units: 2 }]);
  });

  afterAll(async () => {
    await pool.query("DELETE FROM subjects WHERE user_id = $1 AND name = $2", [
      other.userId,
      NEW,
    ]);
  });

  test("can't have its exam date set by me", async () => {
    const { id } = await findByName(other.token, NEW);

    const res = await setExamDate(token, id, { exam_date: "2027-03-15" });

    expect(res.status).toBe(404);
    expect(await findByName(other.token, NEW)).toMatchObject({ exam_date: null });
  });

  test("is untouched when I import the same name", async () => {
    await importAs(token, [{ name: NEW, units: 5 }]);

    expect(await findByName(other.token, NEW)).toMatchObject({ units: 2 });
  });
});
