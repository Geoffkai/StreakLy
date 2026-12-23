import { describe, test, expect, beforeAll, beforeEach, afterAll } from "vitest";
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
const CASED = `Case Test ${RUN}`;

beforeAll(async () => {
  ({ token, userId } = await getTestToken());
});

afterAll(async () => {
  // only this run's own names: deleting every subject wiped the demo seed (D26)
  await pool.query(
    "DELETE FROM subjects WHERE user_id = $1 AND lower(name) = ANY($2::text[])",
    [userId, [EXISTING, NEW, CASED].map((n) => n.toLowerCase())],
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

function create(bearer: string, name: string) {
  return request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${bearer}`)
    .send({ name });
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

describe("subject names that differ only in case", () => {
  beforeEach(async () => {
    await pool.query("DELETE FROM subjects WHERE user_id = $1 AND lower(name) = lower($2)", [
      userId,
      CASED,
    ]);
  });

  async function rows() {
    const { rows } = await pool.query(
      "SELECT name FROM subjects WHERE user_id = $1 AND lower(name) = lower($2)",
      [userId, CASED],
    );
    return rows;
  }

  test("can't be created twice", async () => {
    expect((await create(token, CASED)).status).toBe(201);
    expect((await create(token, CASED.toUpperCase())).status).toBe(409);
  });

  test("can't be reached by renaming, but a subject can change its own case", async () => {
    const { id } = (await create(token, CASED)).body.subject;
    const other = (await create(token, NEW)).body.subject;
    const rename = (subjectId: string, name: string) =>
      request(app)
        .patch(`/subjects/${subjectId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ name });

    expect((await rename(other.id, CASED.toUpperCase())).status).toBe(409);
    expect((await rename(id, CASED.toUpperCase())).status).toBe(200);
    await pool.query("DELETE FROM subjects WHERE id = $1", [other.id]);
  });

  test("end up as one subject when imports and adds overlap", async () => {
    await Promise.all([
      importAs(token, [{ name: CASED, units: 3 }]),
      importAs(token, [{ name: CASED.toUpperCase(), units: 3 }]),
      create(token, CASED.toLowerCase()),
    ]);

    expect(await rows()).toHaveLength(1);
  });

  test("aren't imported when they changed since the user checked them", async () => {
    const stale = await importAs(token, [{ name: CASED, seen: "active" }]);
    expect(stale.status).toBe(409);
    expect(await rows()).toHaveLength(0);

    expect((await importAs(token, [{ name: CASED, seen: "new" }])).status).toBe(200);
    // the same request again, as after a lost reply
    expect((await importAs(token, [{ name: CASED, seen: "new" }])).status).toBe(409);

    const { id } = await findByName(token, CASED);
    await pool.query("UPDATE subjects SET is_archived = true WHERE id = $1", [id]);
    expect((await importAs(token, [{ name: CASED, seen: "active" }])).status).toBe(409);
    expect(await findByName(token, CASED)).toMatchObject({ is_archived: true });
    expect((await importAs(token, [{ name: CASED, seen: "archived" }])).status).toBe(200);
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
