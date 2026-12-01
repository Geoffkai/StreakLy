import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

// a real 1x1 transparent PNG, so storage accepts it as image/png
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

let token: string;
let userId: string;
let subjectId: string;
let topicId: string;
let sessionId: string; //2021-07-05, not shared
let otherSessionId: string; //2021-07-10, not shared, never gets a photo
const uploaded: string[] = []; //every object this file put in the bucket

async function createSession(as: string, day: string, isShared: boolean) {
  const res = await request(app)
    .post("/sessions")
    .set("Authorization", `Bearer ${as}`)
    .send({
      topic_id: topicId,
      started_at: `${day}T09:00:00.000Z`,
      ended_at: `${day}T10:00:00.000Z`,
      local_date: day,
      is_shared: isShared,
    });
  expect(res.status).toBe(201);
  return res.body.session;
}

function askUpload(as: string, id: string, body: object) {
  return request(app)
    .post(`/sessions/${id}/proof-upload`)
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function putProof(as: string, id: string, body: object) {
  return request(app)
    .put(`/sessions/${id}/proof`)
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function deleteProof(as: string, id: string) {
  return request(app)
    .delete(`/sessions/${id}/proof`)
    .set("Authorization", `Bearer ${as}`);
}

function julySessions() {
  return request(app)
    .get("/sessions?from=2021-07-01&to=2021-07-31")
    .set("Authorization", `Bearer ${token}`);
}

function findSession(res: request.Response, id: string) {
  return res.body.sessions.find((s: { id: string }) => s.id === id);
}

// a path that passes the format check but was never uploaded
function unusedPath(id: string) {
  return `${userId}/${id}/${randomUUID()}.png`;
}

// does what the browser does: ask the server for a slot, then upload straight to storage
async function uploadPhoto(id: string): Promise<string> {
  const slot = await askUpload(token, id, { content_type: "image/png" });
  expect(slot.status).toBe(201);
  const { path, token: uploadToken } = slot.body.upload;
  uploaded.push(path);

  const { error } = await createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
  )
    .storage.from("proofs")
    .uploadToSignedUrl(path, uploadToken, PNG, { contentType: "image/png" });
  expect(error).toBeNull();
  return path;
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Proof Test Subject" });
  subjectId = subjectRes.body.subject.id;

  const topicRes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${token}`)
    .send({ subject_id: subjectId, name: "Proof Topic", estimated_hours: 2 });
  topicId = topicRes.body.topic.id;

  sessionId = (await createSession(token, "2021-07-05", false)).id;
  otherSessionId = (await createSession(token, "2021-07-10", false)).id;
});

afterAll(async () => {
  //deleting the subject also deletes its topics and sessions (on delete cascade)
  await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
    subjectId,
    userId,
  ]);
  await pool.end();
});

describe("POST /sessions/:id/proof-upload", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .post(`/sessions/${sessionId}/proof-upload`)
      .send({ content_type: "image/png" });

    expect(res.status).toBe(401);
  });

  test("rejects a content_type that isn't jpeg, png or webp", async () => {
    const res = await askUpload(token, sessionId, { content_type: "image/gif" });

    expect(res.status).toBe(422);
    expect(typeof res.body.message).toBe("string");
  });

  test("rejects a missing content_type", async () => {
    const res = await askUpload(token, sessionId, {});

    expect(res.status).toBe(422);
  });

  test("returns 404 for a session that doesn't exist", async () => {
    const res = await askUpload(token, NIL_ID, { content_type: "image/png" });

    expect(res.status).toBe(404);
  });

  test("returns 404 when the session id isn't a uuid", async () => {
    const res = await askUpload(token, "not-a-uuid", {
      content_type: "image/png",
    });

    expect(res.status).toBe(404);
  });
});

describe("PUT /sessions/:id/proof path checks", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .put(`/sessions/${sessionId}/proof`)
      .send({ path: unusedPath(sessionId) });

    expect(res.status).toBe(401);
  });

  test("rejects a missing path", async () => {
    const res = await putProof(token, sessionId, {});

    expect(res.status).toBe(422);
  });

  test("rejects a path in another user's folder", async () => {
    const res = await putProof(token, sessionId, {
      path: `${NIL_ID}/${sessionId}/${randomUUID()}.png`,
    });

    expect(res.status).toBe(422);
  });

  test("rejects a path in another session's folder", async () => {
    const res = await putProof(token, sessionId, {
      path: unusedPath(otherSessionId),
    });

    expect(res.status).toBe(422);
  });

  test("rejects a path that climbs out with ../", async () => {
    const res = await putProof(token, sessionId, {
      path: `${userId}/${sessionId}/../${otherSessionId}/${randomUUID()}.png`,
    });

    expect(res.status).toBe(422);
  });

  test("rejects an uppercase file name", async () => {
    const res = await putProof(token, sessionId, {
      path: `${userId}/${sessionId}/${randomUUID().toUpperCase()}.png`,
    });

    expect(res.status).toBe(422);
  });

  test("rejects a file name that isn't a uuid", async () => {
    const res = await putProof(token, sessionId, {
      path: `${userId}/${sessionId}/photo.png`,
    });

    expect(res.status).toBe(422);
  });

  test("rejects an extension outside jpg, png and webp", async () => {
    const res = await putProof(token, sessionId, {
      path: `${userId}/${sessionId}/${randomUUID()}.gif`,
    });

    expect(res.status).toBe(422);
  });

  test("returns 404 for a session that doesn't exist", async () => {
    const res = await putProof(token, NIL_ID, { path: unusedPath(NIL_ID) });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /sessions/:id/proof without storage", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).delete(`/sessions/${sessionId}/proof`);

    expect(res.status).toBe(401);
  });

  test("returns 404 for a session that doesn't exist", async () => {
    const res = await deleteProof(token, NIL_ID);

    expect(res.status).toBe(404);
  });
});

describe(
  "proof photos in storage",
  () => {
    let admin: ReturnType<typeof createClient>;
    let firstPath: string;
    let firstUrl: string;

    async function objectsIn(id: string): Promise<string[]> {
      const { data, error } = await admin.storage
        .from("proofs")
        .list(`${userId}/${id}`);
      expect(error).toBeNull();
      return (data ?? []).map((o) => `${userId}/${id}/${o.name}`);
    }

    beforeAll(() => {
      admin = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
    });

    afterAll(async () => {
      //best effort: most are already gone, removing a missing object is not an error
      if (uploaded.length > 0) {
        await admin.storage.from("proofs").remove(uploaded);
      }
    });

    test("a new session starts with proof_url null and never exposes the raw path", async () => {
      const session = await createSession(token, "2021-07-15", false);

      expect(session.proof_url).toBeNull();
      expect(session).not.toHaveProperty("proof_image_path");
    });

    test("gives an upload slot inside the caller's folder for this session", async () => {
      const res = await askUpload(token, sessionId, { content_type: "image/png" });

      expect(res.status).toBe(201);
      expect(res.body.upload.path).toMatch(
        new RegExp(`^${userId}/${sessionId}/[0-9a-f-]{36}\\.png$`),
      );
      expect(typeof res.body.upload.token).toBe("string");
      expect(res.body.upload.token.length).toBeGreaterThan(0);
    });

    test("names jpeg uploads .jpg and webp uploads .webp", async () => {
      const jpeg = await askUpload(token, sessionId, {
        content_type: "image/jpeg",
      });
      const webp = await askUpload(token, sessionId, {
        content_type: "image/webp",
      });

      expect(jpeg.status).toBe(201);
      expect(jpeg.body.upload.path).toMatch(/\.jpg$/);
      expect(webp.status).toBe(201);
      expect(webp.body.upload.path).toMatch(/\.webp$/);
    });

    test("asking for a slot writes nothing to the session", async () => {
      await askUpload(token, sessionId, { content_type: "image/png" });

      expect(findSession(await julySessions(), sessionId).proof_url).toBeNull();
    });

    test("rejects a well-formed path that was never uploaded", async () => {
      const res = await putProof(token, sessionId, {
        path: unusedPath(sessionId),
      });

      expect(res.status).toBe(422);
      expect(res.body.message).toBe("Upload the photo first");
    });

    test("rejects a slot the server handed out but nobody uploaded to", async () => {
      const slot = await askUpload(token, sessionId, {
        content_type: "image/png",
      });

      const res = await putProof(token, sessionId, {
        path: slot.body.upload.path,
      });

      expect(res.status).toBe(422);
    });

    test("attaches an uploaded photo and returns a signed https proof_url", async () => {
      firstPath = await uploadPhoto(sessionId);

      const res = await putProof(token, sessionId, { path: firstPath });

      expect(res.status).toBe(200);
      expect(res.body.session.id).toBe(sessionId);
      expect(res.body.session.proof_url).toMatch(/^https:\/\//);
      expect(res.body.session).not.toHaveProperty("proof_image_path");
      firstUrl = res.body.session.proof_url;
    });

    test("the signed proof_url actually serves the image", async () => {
      const res = await fetch(firstUrl);

      expect(res.status).toBe(200);
      expect(Buffer.from(await res.arrayBuffer()).equals(PNG)).toBe(true);
    });

    test("GET /sessions shows the photo on that session only", async () => {
      const res = await julySessions();

      expect(res.status).toBe(200);
      expect(findSession(res, sessionId).proof_url).toMatch(/^https:\/\//);
      expect(findSession(res, otherSessionId).proof_url).toBeNull();
      for (const s of res.body.sessions) {
        expect(s).not.toHaveProperty("proof_image_path");
      }
    });

    test("PATCH /sessions/:id/shared keeps returning the signed proof_url", async () => {
      const res = await request(app)
        .patch(`/sessions/${sessionId}/shared`)
        .set("Authorization", `Bearer ${token}`)
        .send({ is_shared: false });

      expect(res.status).toBe(200);
      expect(res.body.session.proof_url).toMatch(/^https:\/\//);
    });

    test("replacing the photo swaps the link and removes the old object", async () => {
      const secondPath = await uploadPhoto(sessionId);

      const res = await putProof(token, sessionId, { path: secondPath });

      expect(res.status).toBe(200);
      expect(res.body.session.proof_url).toMatch(/^https:\/\//);
      expect(res.body.session.proof_url).not.toBe(firstUrl);
      expect(await objectsIn(sessionId)).toEqual([secondPath]);
    });

    test("removing the photo clears proof_url and deletes the object", async () => {
      const res = await deleteProof(token, sessionId);

      expect(res.status).toBe(204);
      expect(findSession(await julySessions(), sessionId).proof_url).toBeNull();
      expect(await objectsIn(sessionId)).toEqual([]);
    });

    test("removing a photo that's already gone still returns 204", async () => {
      const res = await deleteProof(token, sessionId);

      expect(res.status).toBe(204);
    });

    test("deleting the session also deletes its photo object", async () => {
      const doomed = await createSession(token, "2021-07-20", false);
      const path = await uploadPhoto(doomed.id);
      expect((await putProof(token, doomed.id, { path })).status).toBe(200);

      const res = await request(app)
        .delete(`/sessions/${doomed.id}`)
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(204);
      expect(await objectsIn(doomed.id)).toEqual([]);
    });

    // needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
    describe.skipIf(!process.env.TEST_USER2_EMAIL)(
      "proof photos between two users",
      () => {
        let friendToken: string;
        let friendId: string;
        let sharedId: string; //2021-07-25, shared, has a photo
        let unsharedId: string; //2021-07-26, not shared, has a photo
        let createdFriendshipId: string | undefined; //only set when this file made the friendship

        async function deleteFriendshipBetween(a: string, b: string) {
          await pool.query(
            `DELETE FROM friendships
            WHERE (requester_id = $1 AND addressee_id = $2)
              OR (requester_id = $2 AND addressee_id = $1)`,
            [a, b],
          );
        }

        function friendFeed() {
          return request(app)
            .get("/feed")
            .set("Authorization", `Bearer ${friendToken}`);
        }

        beforeAll(async () => {
          ({ token: friendToken, userId: friendId } = await getTestToken(2));

          //the seed already makes these two friends; reuse that row so the demo keeps it
          const { rows } = await pool.query<{ status: string }>(
            `SELECT status FROM friendships
            WHERE (requester_id = $1 AND addressee_id = $2)
              OR (requester_id = $2 AND addressee_id = $1)`,
            [userId, friendId],
          );

          if (rows[0]?.status !== "accepted") {
            //a crashed run's pending request would make the request below a 409
            await deleteFriendshipBetween(userId, friendId);

            const sent = await request(app)
              .post("/friends/requests")
              .set("Authorization", `Bearer ${token}`)
              .send({ user_id: friendId });
            expect(sent.status).toBe(201);
            createdFriendshipId = sent.body.request.friendship_id;
            const accepted = await request(app)
              .patch(`/friends/requests/${createdFriendshipId}`)
              .set("Authorization", `Bearer ${friendToken}`)
              .send({ action: "accept" });
            expect(accepted.status).toBe(200);
          }

          sharedId = (await createSession(token, "2021-07-25", true)).id;
          unsharedId = (await createSession(token, "2021-07-26", false)).id;
          for (const id of [sharedId, unsharedId]) {
            const path = await uploadPhoto(id);
            expect((await putProof(token, id, { path })).status).toBe(200);
          }
        });

        afterAll(async () => {
          if (createdFriendshipId) {
            await pool.query("DELETE FROM friendships WHERE id = $1", [
              createdFriendshipId,
            ]);
          }
        });

        test("a friend sees the photo on a shared post", async () => {
          const res = await friendFeed();
          const post = res.body.posts.find(
            (p: { id: string }) => p.id === sharedId,
          );

          expect(res.status).toBe(200);
          expect(post.proof_url).toMatch(/^https:\/\//);
          expect(post).not.toHaveProperty("proof_image_path");
        });

        test("an unshared session's photo never reaches the feed", async () => {
          const res = await friendFeed();

          //the object path contains the session id, so any leaked link would contain it too
          expect(JSON.stringify(res.body)).not.toContain(unsharedId);
        });

        test("another user can't ask for an upload slot on your session", async () => {
          const res = await askUpload(friendToken, sharedId, {
            content_type: "image/png",
          });

          expect(res.status).toBe(404);
        });

        test("another user can't attach a photo to your session", async () => {
          const res = await putProof(friendToken, sharedId, {
            path: `${friendId}/${sharedId}/${randomUUID()}.png`,
          });

          expect(res.status).toBe(404);
        });

        test("another user can't remove your photo", async () => {
          const res = await deleteProof(friendToken, sharedId);

          expect(res.status).toBe(404);
          expect(await objectsIn(sharedId)).toHaveLength(1);
        });
      },
    );
  },
);
