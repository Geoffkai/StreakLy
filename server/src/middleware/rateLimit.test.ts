import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeIpLimiter, userLimiter } from "./rateLimit";

// the unit env sets RATE_LIMIT=off; these cases need the limiter on
const saved = process.env.RATE_LIMIT;
beforeEach(() => {
  delete process.env.RATE_LIMIT;
});
afterEach(() => {
  if (saved === undefined) delete process.env.RATE_LIMIT;
  else process.env.RATE_LIMIT = saved;
});

function makeApp(methods?: string[]) {
  const app = express();
  // stands in for requireAuth: the user id comes from a header
  app.use((req, res, next) => {
    res.locals.userId = req.header("x-user");
    next();
  });
  app.use(userLimiter({ windowMs: 60_000, limit: 2, message: "slow down", methods }));
  app.all("/x", (_req, res) => res.json({}));
  return app;
}

describe("userLimiter", () => {
  it("blocks the 3rd request by the same user with a json 429", async () => {
    const app = makeApp();
    await request(app).get("/x").set("x-user", "a").expect(200);
    await request(app).get("/x").set("x-user", "a").expect(200);
    const res = await request(app).get("/x").set("x-user", "a");
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ message: "slow down" });
    expect(res.headers.ratelimit).toBeDefined();
  });

  it("does not affect a different user", async () => {
    const app = makeApp();
    for (let i = 0; i < 3; i++) await request(app).get("/x").set("x-user", "a");
    await request(app).get("/x").set("x-user", "b").expect(200);
  });

  it("never counts methods outside the list", async () => {
    const app = makeApp(["POST"]);
    for (let i = 0; i < 5; i++) await request(app).get("/x").set("x-user", "a").expect(200);
    await request(app).post("/x").set("x-user", "a").expect(200);
    await request(app).post("/x").set("x-user", "a").expect(200);
    await request(app).post("/x").set("x-user", "a").expect(429);
  });

  it("is off when RATE_LIMIT=off", async () => {
    process.env.RATE_LIMIT = "off";
    const app = makeApp();
    for (let i = 0; i < 5; i++) await request(app).get("/x").set("x-user", "a").expect(200);
  });
});

describe("ipLimiter", () => {
  it("limits other paths but never health checks", async () => {
    const app = express();
    app.use(makeIpLimiter(1));
    app.get("/x", (_req, res) => res.json({}));
    app.get("/health", (_req, res) => res.json({}));
    app.get("/health/db", (_req, res) => res.json({}));
    await request(app).get("/x").expect(200);
    await request(app).get("/x").expect(429);
    for (let i = 0; i < 3; i++) {
      await request(app).get("/health").expect(200);
      await request(app).get("/health/db").expect(200);
    }
  });
});

describe("userLimiter without auth", () => {
  it("throws instead of sharing one bucket", async () => {
    const app = express();
    app.use(userLimiter({ windowMs: 60_000, limit: 2, message: "x" }));
    app.get("/x", (_req, res) => res.json({}));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await request(app).get("/x").expect(500);
    spy.mockRestore();
  });
});
