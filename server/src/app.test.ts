import { describe, test, expect } from "vitest";
import request from "supertest";
import { app } from "./app";

describe("GET /health", () => {
  test("checks the server connection", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
