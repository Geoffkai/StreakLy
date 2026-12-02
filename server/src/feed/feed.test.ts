import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

const POST_KEYS = [
  "duration_seconds",
  "id",
  "local_date",
  "my_reaction",
  "proof_url",
  "reactions",
  "started_at",
  "subject_id",
  "subject_name",
  "topic_name",
  "user_id",
  "user_name",
  "user_streak",
];

let token: string;
let userId: string;
let subjectId: string;
let ownSharedSessionId: string; //2021-04-05, shared by the caller themself

// the server only accepts a today within a day of its own utc date
const serverToday = new Date().toISOString().slice(0, 10);

function getFeed(as: string, today?: string) {
  return request(app)
    .get("/feed")
    .query(today === undefined ? {} : { today })
    .set("Authorization", `Bearer ${as}`);
}

function putReaction(as: string, sessionId: string, body: object) {
  return request(app)
    .put(`/feed/${sessionId}/reaction`)
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function deleteReaction(as: string, sessionId: string) {
  return request(app)
    .delete(`/feed/${sessionId}/reaction`)
    .set("Authorization", `Bearer ${as}`);
}

function postIds(res: request.Response): string[] {
  return res.body.posts.map((p: { id: string }) => p.id);
}

async function createSession(
  as: string,
  topicId: string,
  day: string,
  isShared: boolean,
) {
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
  return res.body.session.id as string;
}

async function createTopic(as: string, subjectName: string) {
  const subjectRes = await request(app)
    .post("/subjects")
    .set("Authorization", `Bearer ${as}`)
    .send({ name: subjectName });
  const topicRes = await request(app)
    .post("/topics")
    .set("Authorization", `Bearer ${as}`)
    .send({
      subject_id: subjectRes.body.subject.id,
      name: "Feed Topic",
      estimated_hours: 1,
    });
  return {
    subjectId: subjectRes.body.subject.id as string,
    topicId: topicRes.body.topic.id as string,
  };
}

async function deleteFriendshipBetween(a: string, b: string) {
  await pool.query(
    `DELETE FROM friendships
    WHERE (requester_id = $1 AND addressee_id = $2)
      OR (requester_id = $2 AND addressee_id = $1)`,
    [a, b],
  );
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());

  const fixture = await createTopic(token, "Feed Test Subject");
  subjectId = fixture.subjectId;
  ownSharedSessionId = await createSession(
    token,
    fixture.topicId,
    "2021-04-05",
    true,
  );
});

afterAll(async () => {
  //deleting the subject also deletes its topics, sessions and their reactions (on delete cascade)
  await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
    subjectId,
    userId,
  ]);
  await pool.end();
});

describe("GET /feed", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/feed");

    expect(res.status).toBe(401);
  });

  test("returns a posts array", async () => {
    const res = await getFeed(token);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.posts)).toBe(true);
  });

  test("never shows the caller their own sessions, even shared ones", async () => {
    const res = await getFeed(token);

    expect(postIds(res)).not.toContain(ownSharedSessionId);
    for (const post of res.body.posts) {
      expect(post.user_id).not.toBe(userId);
    }
  });

  test("user_streak is null on every post when no today is sent", async () => {
    const res = await getFeed(token);

    for (const post of res.body.posts) {
      expect(post.user_streak).toBeNull();
    }
  });

  test("rejects a today that isn't a real date", async () => {
    const res = await getFeed(token, "2021-02-30");

    expect(res.status).toBe(422);
    expect(typeof res.body.message).toBe("string");
  });

  test("rejects a today that isn't YYYY-MM-DD", async () => {
    const res = await getFeed(token, "April 11");

    expect(res.status).toBe(422);
  });

  test("rejects a past today, so streaks can't be replayed day by day", async () => {
    const res = await getFeed(token, "2021-04-11");

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ message: "today must be your current date" });
  });
});

describe("PUT /feed/:sessionId/reaction", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .put(`/feed/${NIL_ID}/reaction`)
      .send({ type: "fire" });

    expect(res.status).toBe(401);
  });

  test("rejects a type outside fire, clap and heart", async () => {
    const res = await putReaction(token, NIL_ID, { type: "love" });

    expect(res.status).toBe(422);
  });

  test("rejects a missing type", async () => {
    const res = await putReaction(token, NIL_ID, {});

    expect(res.status).toBe(422);
  });

  test("returns 404 for a session that doesn't exist", async () => {
    const res = await putReaction(token, NIL_ID, { type: "fire" });

    expect(res.status).toBe(404);
  });

  test("returns 404 when the session id isn't a uuid", async () => {
    const res = await putReaction(token, "not-a-uuid", { type: "fire" });

    expect(res.status).toBe(404);
  });

  test("a user can't react to their own shared session", async () => {
    const res = await putReaction(token, ownSharedSessionId, { type: "fire" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /feed/:sessionId/reaction", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).delete(`/feed/${NIL_ID}/reaction`);

    expect(res.status).toBe(401);
  });

  test("returns 404 when the caller has no reaction there", async () => {
    const res = await deleteReaction(token, NIL_ID);

    expect(res.status).toBe(404);
  });

  test("returns 404 when the session id isn't a uuid", async () => {
    const res = await deleteReaction(token, "not-a-uuid");

    expect(res.status).toBe(404);
  });
});

// needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
describe.skipIf(!process.env.TEST_USER2_EMAIL)("feed between two users", () => {
  let friendToken: string;
  let friendId: string;
  let friendSubjectId: string;
  let sharedId: string; //friend's session, 2021-04-10, shared
  let unsharedId: string; //friend's session, 2021-04-11, not shared
  let friendshipId: string;

  function findPost(res: request.Response, id: string) {
    return res.body.posts.find((p: { id: string }) => p.id === id);
  }

  beforeAll(async () => {
    ({ token: friendToken, userId: friendId } = await getTestToken(2));

    //a leftover friendship from a crashed run would change every result below
    await deleteFriendshipBetween(userId, friendId);

    const fixture = await createTopic(friendToken, "Feed Test Subject");
    friendSubjectId = fixture.subjectId;
    sharedId = await createSession(
      friendToken,
      fixture.topicId,
      "2021-04-10",
      true,
    );
    unsharedId = await createSession(
      friendToken,
      fixture.topicId,
      "2021-04-11",
      false,
    );
  });

  afterAll(async () => {
    await deleteFriendshipBetween(userId, friendId);
    await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
      friendSubjectId,
      friendId,
    ]);
  });

  test("a non-friend's shared session is hidden and can't be reacted to", async () => {
    const feed = await getFeed(token);
    const reaction = await putReaction(token, sharedId, { type: "fire" });

    expect(postIds(feed)).not.toContain(sharedId);
    expect(reaction.status).toBe(404);
  });

  test("a pending request doesn't reveal the other user's posts", async () => {
    const sent = await request(app)
      .post("/friends/requests")
      .set("Authorization", `Bearer ${token}`)
      .send({ user_id: friendId });
    expect(sent.status).toBe(201);
    friendshipId = sent.body.request.friendship_id;

    const feed = await getFeed(token);
    const reaction = await putReaction(token, sharedId, { type: "fire" });

    expect(postIds(feed)).not.toContain(sharedId);
    expect(reaction.status).toBe(404);
  });

  test("after acceptance the feed shows the friend's shared session only", async () => {
    const accepted = await request(app)
      .patch(`/friends/requests/${friendshipId}`)
      .set("Authorization", `Bearer ${friendToken}`)
      .send({ action: "accept" });
    expect(accepted.status).toBe(200);

    const res = await getFeed(token);

    expect(res.status).toBe(200);
    expect(postIds(res)).toContain(sharedId);
    expect(postIds(res)).not.toContain(unsharedId);
    expect(postIds(res)).not.toContain(ownSharedSessionId);
  });

  test("a post has exactly the contract's fields, with zero reactions to start", async () => {
    const post = findPost(await getFeed(token), sharedId);

    //no extra columns (ended_at, proof_image_path, is_shared...) leak into the feed
    expect(Object.keys(post).sort()).toEqual(POST_KEYS);
    expect(post).toMatchObject({
      user_id: friendId,
      topic_name: "Feed Topic",
      subject_name: "Feed Test Subject",
      duration_seconds: 3600,
      local_date: "2021-04-10",
      reactions: { fire: 0, clap: 0, heart: 0 },
      my_reaction: null,
      user_streak: null,
    });
  });

  // exact streak values are checked in progress.test.ts (findCurrentStreaks)
  test("user_streak is the friend's current streak when today is sent", async () => {
    const res = await getFeed(token, serverToday);

    expect(res.status).toBe(200);
    expect(findPost(res, sharedId).user_streak).toEqual(expect.any(Number));
  });

  test("friendship works in both directions: the addressee sees the requester's shared session", async () => {
    const res = await getFeed(friendToken);

    expect(postIds(res)).toContain(ownSharedSessionId);
    expect(postIds(res)).not.toContain(sharedId);
  });

  test("reacting fire sets my_reaction and the fire count", async () => {
    const res = await putReaction(token, sharedId, { type: "fire" });

    expect(res.status).toBe(200);
    expect(res.body.reaction).toEqual({ session_id: sharedId, type: "fire" });

    const post = findPost(await getFeed(token), sharedId);
    expect(post.my_reaction).toBe("fire");
    expect(post.reactions).toEqual({ fire: 1, clap: 0, heart: 0 });
  });

  test("reacting again replaces the reaction instead of adding a second", async () => {
    const res = await putReaction(token, sharedId, { type: "heart" });

    expect(res.status).toBe(200);
    expect(res.body.reaction.type).toBe("heart");

    const post = findPost(await getFeed(token), sharedId);
    expect(post.my_reaction).toBe("heart");
    expect(post.reactions).toEqual({ fire: 0, clap: 0, heart: 1 });
  });

  test("a friend's unshared session can't be reacted to", async () => {
    const res = await putReaction(token, unsharedId, { type: "clap" });

    expect(res.status).toBe(404);
  });

  test("removing a reaction clears it, then 404s when removed again", async () => {
    const first = await deleteReaction(token, sharedId);
    expect(first.status).toBe(204);

    const post = findPost(await getFeed(token), sharedId);
    expect(post.my_reaction).toBeNull();
    expect(post.reactions).toEqual({ fire: 0, clap: 0, heart: 0 });

    const second = await deleteReaction(token, sharedId);
    expect(second.status).toBe(404);
  });

  test("after unfriending, the posts vanish and reacting gives 404", async () => {
    const removed = await request(app)
      .delete(`/friends/${friendshipId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(removed.status).toBe(204);

    const feed = await getFeed(token);
    const reaction = await putReaction(token, sharedId, { type: "fire" });

    expect(postIds(feed)).not.toContain(sharedId);
    expect(reaction.status).toBe(404);
  });
});
