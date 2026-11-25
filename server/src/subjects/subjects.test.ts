import { describe, test, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";

let token: string;

beforeAll(async () => {
  token = await getTestToken();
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
