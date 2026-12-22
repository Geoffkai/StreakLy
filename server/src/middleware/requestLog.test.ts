import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestLog } from "./requestLog";

function makeApp() {
  const app = express();
  app.use(requestLog);
  app.get("/x", (_req, res) => {
    res.locals.userId = "u1";
    res.status(201).json({});
  });
  app.get("/anon", (_req, res) => res.json({}));
  app.get("/health", (_req, res) => res.json({}));
  app.get("/health/db", (_req, res) => res.json({}));
  return app;
}

describe("requestLog", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs one json line without the query string", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await request(makeApp()).get("/x?q=secret");
    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0][0]);
    expect(line).not.toContain("secret");
    const entry = JSON.parse(line);
    expect(entry).toMatchObject({ method: "GET", path: "/x", status: 201, user: "u1" });
    expect(typeof entry.ms).toBe("number");
  });

  it("logs user null when unauthenticated", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await request(makeApp()).get("/anon");
    expect(JSON.parse(String(spy.mock.calls[0][0])).user).toBeNull();
  });

  it("skips health checks", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await request(makeApp()).get("/health");
    await request(makeApp()).get("/health/db");
    expect(spy).not.toHaveBeenCalled();
  });
});
