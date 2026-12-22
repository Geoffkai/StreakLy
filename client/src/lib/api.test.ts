import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({ supabase: { auth: { getSession } } }));

import { apiFetch } from "./api";

const fetchMock = vi.fn();

function reply(status: number, body?: unknown) {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

function sentHeaders() {
  return fetchMock.mock.calls[0][1].headers as Record<string, string>;
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  getSession.mockResolvedValue({ data: { session: null } });
});

afterEach(() => {
  fetchMock.mockReset();
  getSession.mockReset();
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("sends no Authorization header when logged out", async () => {
    fetchMock.mockResolvedValue(reply(200, { ok: true }));
    await apiFetch("/subjects");
    expect(sentHeaders()).not.toHaveProperty("Authorization");
    expect(sentHeaders()["Content-Type"]).toBe("application/json");
  });

  it("sends the bearer token when there is a session", async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: "tok", user: { id: "u1" } } } });
    fetchMock.mockResolvedValue(reply(200, { ok: true }));
    await apiFetch("/subjects");
    expect(sentHeaders().Authorization).toBe("Bearer tok");
  });

  it("returns null for a 204", async () => {
    fetchMock.mockResolvedValue(reply(204));
    expect(await apiFetch("/sessions/1", { method: "DELETE" })).toBeNull();
  });

  it("throws the server's message on a non-OK reply", async () => {
    fetchMock.mockResolvedValue(reply(400, { message: "Name is required" }));
    await expect(apiFetch("/subjects", { method: "POST" })).rejects.toThrow("Name is required");
  });
});
