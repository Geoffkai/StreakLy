import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({ supabase: { auth: { getSession } } }));

import { apiFetch, cachedGet } from "./api";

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

  it("says it can't reach StreakLy when the request fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(apiFetch("/subjects")).rejects.toThrow("Can't reach StreakLy. Check your connection and try again.");
  });

  it("says the same for an OK reply that is not JSON", async () => {
    fetchMock.mockResolvedValue({ status: 200, ok: true, json: async () => { throw new SyntaxError("bad"); } } as unknown as Response);
    await expect(apiFetch("/subjects")).rejects.toThrow("Can't reach StreakLy. Check your connection and try again.");
  });

  it("empties the GET cache after a write", async () => {
    fetchMock.mockResolvedValue(reply(200, { subjects: [] }));
    await apiFetch("/subjects");
    expect(cachedGet("/subjects")).toEqual({ subjects: [] });
    fetchMock.mockResolvedValue(reply(201, { subject: {} }));
    await apiFetch("/subjects", { method: "POST" });
    expect(cachedGet("/subjects")).toBeUndefined();
  });

  it("throws the server's message on a non-OK reply", async () => {
    fetchMock.mockResolvedValue(reply(400, { message: "Name is required" }));
    await expect(apiFetch("/subjects", { method: "POST" })).rejects.toThrow("Name is required");
  });
});
