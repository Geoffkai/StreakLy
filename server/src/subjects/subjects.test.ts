import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

let userId: string;
let token: string;

beforeAll(async () => {
  const res = await getTestToken();
  ({ token, userId } = res);
});

afterAll(async () => {
  //runs even if a test failed, so leftover rows never break the next run
  await pool.query("DELETE FROM subjects WHERE user_id = $1", [userId]);
  await pool.end(); //close DB connections so Vitest can exit
});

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
