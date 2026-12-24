import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";
import { supabaseAdmin } from "../lib/storage";

// a real 1x1 transparent PNG, so storage accepts it as image/png
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const PROFILE_KEYS = [
  "created_at",
  "friend_count",
  "name",
  "session_count",
  "study_time",
  "subject_count",
  "total_seconds",
];

let token: string;
let userId: string;
let originalName: string | undefined; //TEST_USER's name before this file renamed it
let originalStudyTime: string | null | undefined;
let throwawayId: string | undefined; //the only account DELETE /me is ever sent for

function getMe(as: string) {
  return request(app).get("/me").set("Authorization", `Bearer ${as}`);
}

function patchMe(as: string, body: object) {
  return request(app)
    .patch("/me")
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function anonClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// every object under <id>/, one level of session folders deep
async function objectsOf(id: string): Promise<string[]> {
  const bucket = supabaseAdmin.storage.from("proofs");
  const { data: folders, error } = await bucket.list(id);
  expect(error).toBeNull();

  const paths: string[] = [];
  for (const folder of folders ?? []) {
    const { data: files } = await bucket.list(`${id}/${folder.name}`);
    for (const file of files ?? []) paths.push(`${id}/${folder.name}/${file.name}`);
  }
  return paths;
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const res = await getMe(token);
  expect(res.status).toBe(200);
  originalName = res.body.profile.name;
  originalStudyTime = res.body.profile.study_time;
});

afterAll(async () => {
  try {
    //straight to the db, so the seed name comes back even if PATCH /me is broken
    if (originalName !== undefined) {
      await pool.query("UPDATE profiles SET name = $1 WHERE id = $2", [
        originalName,
        userId,
      ]);
    }

    if (originalStudyTime !== undefined) {
      await pool.query("UPDATE profiles SET study_time = $1 WHERE id = $2", [
        originalStudyTime,
        userId,
      ]);
    }

    //a failed DELETE /me test must not leave the throwaway account or its photos behind
    if (throwawayId && throwawayId !== userId) {
      const leftovers = await objectsOf(throwawayId);
      if (leftovers.length > 0) {
        await supabaseAdmin.storage.from("proofs").remove(leftovers);
      }
      const { data } = await supabaseAdmin.auth.admin.getUserById(throwawayId);
      if (data.user) await supabaseAdmin.auth.admin.deleteUser(throwawayId);
    }
  } finally {
    await pool.end();
  }
});

describe("GET /me", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/me");

    expect(res.status).toBe(401);
  });

  test("returns exactly the profile fields, with whole-number totals", async () => {
    const res = await getMe(token);

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.profile).sort()).toEqual(PROFILE_KEYS);

    const { name, created_at, study_time, ...totals } = res.body.profile;
    expect(typeof name).toBe("string");
    expect(Number.isNaN(Date.parse(created_at))).toBe(false);
    for (const value of Object.values(totals)) {
      //pg sends count()/sum() as strings unless cast to int
      expect(Number.isInteger(value)).toBe(true);
      expect(value as number).toBeGreaterThanOrEqual(0);
    }
  });

  test("totals match the database: archived subjects and pending requests don't count", async () => {
    const res = await getMe(token);

    const { rows } = await pool.query(
      `SELECT
        (SELECT coalesce(sum(duration_seconds), 0)::int FROM study_sessions WHERE user_id = $1) AS total_seconds,
        (SELECT count(*)::int FROM study_sessions WHERE user_id = $1) AS session_count,
        (SELECT count(*)::int FROM subjects WHERE user_id = $1 AND is_archived = false) AS subject_count,
        (SELECT count(*)::int FROM friendships
          WHERE status = 'accepted' AND (requester_id = $1 OR addressee_id = $1)) AS friend_count`,
      [userId],
    );

    expect(res.body.profile).toMatchObject(rows[0]);
  });
});

describe("PATCH /me", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).patch("/me").send({ name: "Nobody" });

    expect(res.status).toBe(401);
  });

  test("rejects an empty name", async () => {
    const res = await patchMe(token, { name: "" });

    expect(res.status).toBe(422);
    expect(typeof res.body.message).toBe("string");
  });

  test("rejects a name of only spaces", async () => {
    const res = await patchMe(token, { name: "    " });

    expect(res.status).toBe(422);
  });

  test("rejects a name longer than 50 characters", async () => {
    const res = await patchMe(token, { name: "a".repeat(51) });

    expect(res.status).toBe(422);
  });

  test("rejects a name that isn't a string", async () => {
    const res = await patchMe(token, { name: 123 });

    expect(res.status).toBe(422);
  });

  test("rejects a missing name", async () => {
    const res = await patchMe(token, {});

    expect(res.status).toBe(422);
  });

  // invisible or reordering characters would let a name pass for someone else's in search and the feed
  test.each([
    ["a null character", "a\u0000b"],
    ["a zero-width space", "\u200B"],
    ["a right-to-left override", "x\u202Eevil"],
  ])("rejects a name with %s", async (_label, name) => {
    const res = await patchMe(token, { name });

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ message: "Name must be 1 to 50 characters" });
  });

  test("a rejected rename leaves the name as it was", async () => {
    await patchMe(token, { name: "   " });

    expect((await getMe(token)).body.profile.name).toBe(originalName);
  });

  test("trims the name and returns it", async () => {
    const res = await patchMe(token, { name: "  Profile Test Name  " });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ profile: { name: "Profile Test Name" } });
    expect((await getMe(token)).body.profile.name).toBe("Profile Test Name");
  });

  test("accepts exactly 50 characters, counted after trimming", async () => {
    const fifty = "b".repeat(50);
    const res = await patchMe(token, { name: `  ${fifty}  ` });

    expect(res.status).toBe(200);
    expect(res.body.profile.name).toBe(fifty);
  });
});

describe("PATCH /me/study-time", () => {
  function setStudyTime(body: object) {
    return request(app)
      .patch("/me/study-time")
      .set("Authorization", `Bearer ${token}`)
      .send(body);
  }

  test("rejects a request without a token", async () => {
    const res = await request(app).patch("/me/study-time").send({ study_time: "Noon" });

    expect(res.status).toBe(401);
  });

  test("sets and clears the study time", async () => {
    const set = await setStudyTime({ study_time: "  After dinner, at my desk  " });
    expect(set.status).toBe(200);
    expect(set.body).toEqual({ profile: { study_time: "After dinner, at my desk" } });
    expect((await getMe(token)).body.profile.study_time).toBe("After dinner, at my desk");

    const cleared = await setStudyTime({ study_time: null });
    expect(cleared.status).toBe(200);
    expect((await getMe(token)).body.profile.study_time).toBeNull();
  });

  test("rejects a missing or invalid study time and keeps the saved one", async () => {
    expect((await setStudyTime({ study_time: "a".repeat(100) })).status).toBe(200);

    for (const body of [{}, { study_time: "a".repeat(101) }, { study_time: 7 }, { study_time: "a\nb" }]) {
      expect((await setStudyTime(body)).status).toBe(422);
    }

    expect((await getMe(token)).body.profile.study_time).toBe("a".repeat(100));
  });
});

describe("DELETE /me", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).delete("/me");

    expect(res.status).toBe(401);
  });
});

describe("DELETE /me with a throwaway account", () => {
  let doomedToken: string;
  let subjectId: string;
  let archivedSubjectId: string;
  let topicId: string;
  let photoSessionId: string; //2022-05-02, has an attached photo
  let abandonedSessionId: string; //2022-05-03, has an uploaded photo nobody attached
  let friendshipId: string; //throwaway -> TEST_USER, accepted

  function as(t: string) {
    return { Authorization: `Bearer ${t}` };
  }

  async function createSession(day: string) {
    const res = await request(app)
      .post("/sessions")
      .set(as(doomedToken))
      .send({
        topic_id: topicId,
        started_at: `${day}T09:00:00.000Z`,
        ended_at: `${day}T10:00:00.000Z`,
        local_date: day,
        is_shared: false,
      });
    expect(res.status).toBe(201);
    return res.body.session.id as string;
  }

  // does what the browser does: ask for a slot, then upload straight to storage
  async function uploadPhoto(sessionId: string): Promise<string> {
    const slot = await request(app)
      .post(`/sessions/${sessionId}/proof-upload`)
      .set(as(doomedToken))
      .send({ content_type: "image/png" });
    expect(slot.status).toBe(201);
    const { path, token: uploadToken } = slot.body.upload;

    const { error } = await anonClient()
      .storage.from("proofs")
      .uploadToSignedUrl(path, uploadToken, PNG, { contentType: "image/png" });
    expect(error).toBeNull();
    return path;
  }

  beforeAll(async () => {
    const email = `delete-test-${Date.now()}@streakly.test`;
    const password = `${randomUUID()}-Aa1`;

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: "Delete Test" },
    });
    expect(error).toBeNull();
    throwawayId = data.user!.id;

    const signIn = await anonClient().auth.signInWithPassword({ email, password });
    expect(signIn.error).toBeNull();
    doomedToken = signIn.data.session!.access_token;

    //the whole point of the throwaway: never send DELETE /me as a seeded test user
    expect(throwawayId).not.toBe(userId);
    expect(doomedToken).not.toBe(token);
  });

  test("a brand-new account starts at zero", async () => {
    const res = await getMe(doomedToken);

    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({
      name: "Delete Test",
      study_time: null,
      total_seconds: 0,
      session_count: 0,
      subject_count: 0,
      friend_count: 0,
    });
  });

  test("counts all sessions and seconds, but only non-archived subjects", async () => {
    const subject = await request(app)
      .post("/subjects")
      .set(as(doomedToken))
      .send({ name: "Delete Test Subject" });
    subjectId = subject.body.subject.id;

    const topic = await request(app)
      .post("/topics")
      .set(as(doomedToken))
      .send({ subject_id: subjectId, name: "Delete Topic", estimated_hours: 1 });
    topicId = topic.body.topic.id;

    const archived = await request(app)
      .post("/subjects")
      .set(as(doomedToken))
      .send({ name: "Delete Test Archived" });
    archivedSubjectId = archived.body.subject.id;
    const archiving = await request(app)
      .patch(`/subjects/${archivedSubjectId}/archived`)
      .set(as(doomedToken))
      .send({ is_archived: true });
    expect(archiving.status).toBe(200);

    photoSessionId = await createSession("2022-05-02");
    abandonedSessionId = await createSession("2022-05-03");

    const res = await getMe(doomedToken);

    expect(res.body.profile).toMatchObject({
      total_seconds: 7200,
      session_count: 2,
      subject_count: 1,
    });
  });

  test("friend_count ignores a pending request and counts it once accepted", async () => {
    const sent = await request(app)
      .post("/friends/requests")
      .set(as(doomedToken))
      .send({ user_id: userId });
    expect(sent.status).toBe(201);
    friendshipId = sent.body.request.friendship_id;

    expect((await getMe(doomedToken)).body.profile.friend_count).toBe(0);

    const accepted = await request(app)
      .patch(`/friends/requests/${friendshipId}`)
      .set(as(token))
      .send({ action: "accept" });
    expect(accepted.status).toBe(200);

    expect((await getMe(doomedToken)).body.profile.friend_count).toBe(1);
  });

  test("an attached photo and an abandoned upload are both in storage", async () => {
    const attached = await uploadPhoto(photoSessionId);
    const put = await request(app)
      .put(`/sessions/${photoSessionId}/proof`)
      .set(as(doomedToken))
      .send({ path: attached });
    expect(put.status).toBe(200);

    const abandoned = await uploadPhoto(abandonedSessionId);

    expect((await objectsOf(throwawayId!)).sort()).toEqual(
      [attached, abandoned].sort(),
    );
  });

  test("deletes the account with 204 and no body", async () => {
    const res = await request(app).delete("/me").set(as(doomedToken));

    expect(res.status).toBe(204);
    expect(res.text).toBe("");
  });

  test("the auth user is gone", async () => {
    const { data } = await supabaseAdmin.auth.admin.getUserById(throwawayId!);

    expect(data.user).toBeNull();
  });

  test("no profile, subject, topic, session or friendship rows are left", async () => {
    const { rows } = await pool.query(
      `SELECT
        (SELECT count(*)::int FROM profiles WHERE id = $1) AS profiles,
        (SELECT count(*)::int FROM subjects WHERE user_id = $1 OR id = ANY($2::uuid[])) AS subjects,
        (SELECT count(*)::int FROM topics WHERE id = $3) AS topics,
        (SELECT count(*)::int FROM study_sessions WHERE user_id = $1) AS sessions,
        (SELECT count(*)::int FROM friendships
          WHERE id = $4 OR requester_id = $1 OR addressee_id = $1) AS friendships`,
      [throwawayId, [subjectId, archivedSubjectId], topicId, friendshipId],
    );

    expect(rows[0]).toEqual({
      profiles: 0,
      subjects: 0,
      topics: 0,
      sessions: 0,
      friendships: 0,
    });
  });

  test("the attached photo and the abandoned upload are both removed", async () => {
    expect(await objectsOf(throwawayId!)).toEqual([]);
  });

  test("the old token stops working", async () => {
    const res = await getMe(doomedToken);

    expect(res.status).toBe(401);
  });

  test("TEST_USER is untouched and no longer lists the deleted friend", async () => {
    const me = await getMe(token);
    const friends = await request(app).get("/friends").set(as(token));

    expect(me.status).toBe(200);
    expect(
      friends.body.friends.map((f: { user_id: string }) => f.user_id),
    ).not.toContain(throwawayId);
  });
});
