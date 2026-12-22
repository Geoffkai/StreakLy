import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

let token: string;
let userId: string;
let userName: string;

// the server only accepts a today within a day of its own utc date
const serverToday = new Date().toISOString().slice(0, 10);

function search(as: string, q: string) {
  return request(app)
    .get("/friends/search")
    .query({ q })
    .set("Authorization", `Bearer ${as}`);
}

function getLists(as: string, today?: string) {
  return request(app)
    .get("/friends")
    .query(today === undefined ? {} : { today })
    .set("Authorization", `Bearer ${as}`);
}

function sendRequest(as: string, body: object) {
  return request(app)
    .post("/friends/requests")
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function respond(as: string, friendshipId: string, body: object) {
  return request(app)
    .patch(`/friends/requests/${friendshipId}`)
    .set("Authorization", `Bearer ${as}`)
    .send(body);
}

function removeFriendship(as: string, friendshipId: string) {
  return request(app)
    .delete(`/friends/${friendshipId}`)
    .set("Authorization", `Bearer ${as}`);
}

function friendshipIds(list: { friendship_id: string }[]): string[] {
  return list.map((f) => f.friendship_id);
}

async function getName(as: string): Promise<string> {
  const res = await request(app).get("/me").set("Authorization", `Bearer ${as}`);
  return res.body.profile.name;
}

beforeAll(async () => {
  ({ token, userId } = await getTestToken());
  userName = await getName(token);
});

afterAll(async () => {
  await pool.end();
});

describe("GET /friends/search", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/friends/search?q=ab");

    expect(res.status).toBe(401);
  });

  test("rejects a missing q", async () => {
    const res = await request(app)
      .get("/friends/search")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(422);
  });

  test("rejects a q shorter than 2 characters after trimming", async () => {
    const res = await search(token, "  a  ");

    expect(res.status).toBe(422);
  });

  test("rejects a q longer than 50 characters", async () => {
    const res = await search(token, "a".repeat(51));

    expect(res.status).toBe(422);
  });

  test("never returns the caller, even when searching their own name", async () => {
    const res = await search(token, userName.slice(0, 50));

    expect(res.status).toBe(200);
    expect(res.body.users.map((u: { id: string }) => u.id)).not.toContain(
      userId,
    );
  });

  test("returns only id, name and status for each user (no email)", async () => {
    const res = await search(token, userName.slice(0, 2));

    expect(res.status).toBe(200);
    for (const user of res.body.users) {
      expect(Object.keys(user).sort()).toEqual(["id", "name", "status"]);
    }
  });

  test("treats % and _ as plain text, not wildcards", async () => {
    //unescaped, "__" would match every name of 2+ characters
    const res = await search(token, "__");

    expect(res.status).toBe(200);
    for (const user of res.body.users) {
      expect(user.name).toContain("__");
    }
  });
});

describe("GET /friends", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/friends");

    expect(res.status).toBe(401);
  });

  test("returns friends, incoming and outgoing lists", async () => {
    const res = await getLists(token);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.friends)).toBe(true);
    expect(Array.isArray(res.body.incoming)).toBe(true);
    expect(Array.isArray(res.body.outgoing)).toBe(true);
  });

  test("streak is null on every friend when no today is sent", async () => {
    const res = await getLists(token);

    for (const friend of res.body.friends) {
      expect(friend.streak).toBeNull();
    }
  });

  test("pending requests carry no streak, even with today", async () => {
    const res = await getLists(token, serverToday);

    expect(res.status).toBe(200);
    for (const pending of [...res.body.incoming, ...res.body.outgoing]) {
      expect(pending).not.toHaveProperty("streak");
    }
  });

  test("rejects a today that isn't a real date", async () => {
    const res = await getLists(token, "2022-02-30");

    expect(res.status).toBe(422);
    expect(typeof res.body.message).toBe("string");
  });

  test("rejects a today that isn't YYYY-MM-DD", async () => {
    const res = await getLists(token, "tomorrow");

    expect(res.status).toBe(422);
  });

  test("rejects a past today, so streaks can't be replayed day by day", async () => {
    const res = await getLists(token, "2021-04-11");

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ message: "today must be your current date" });
  });
});

describe("POST /friends/requests", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .post("/friends/requests")
      .send({ user_id: NIL_ID });

    expect(res.status).toBe(401);
  });

  test("rejects a friend request to yourself", async () => {
    const res = await sendRequest(token, { user_id: userId });

    expect(res.status).toBe(422);
  });

  test("rejects a friend request to yourself written in uppercase", async () => {
    //postgres reads an uppercase uuid as the same id
    const res = await sendRequest(token, { user_id: userId.toUpperCase() });

    expect(res.status).toBe(422);
  });

  test("rejects a user_id that isn't a string", async () => {
    const res = await sendRequest(token, { user_id: 123 });

    expect(res.status).toBe(422);
  });

  test("rejects a missing user_id", async () => {
    const res = await sendRequest(token, {});

    expect(res.status).toBe(422);
  });

  test("returns 404 when no such user exists", async () => {
    const res = await sendRequest(token, { user_id: NIL_ID });

    expect(res.status).toBe(404);
  });

  test("returns 404 when user_id isn't a uuid", async () => {
    const res = await sendRequest(token, { user_id: "not-a-uuid" });

    expect(res.status).toBe(404);
  });
});

describe("PATCH /friends/requests/:id", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app)
      .patch(`/friends/requests/${NIL_ID}`)
      .send({ action: "accept" });

    expect(res.status).toBe(401);
  });

  test("rejects an action other than accept or decline", async () => {
    const res = await respond(token, NIL_ID, { action: "maybe" });

    expect(res.status).toBe(422);
  });

  test("rejects a missing action", async () => {
    const res = await respond(token, NIL_ID, {});

    expect(res.status).toBe(422);
  });

  test("returns 404 when accepting an id that matches nothing", async () => {
    const res = await respond(token, NIL_ID, { action: "accept" });

    expect(res.status).toBe(404);
  });

  test("returns 404 when declining an id that matches nothing", async () => {
    const res = await respond(token, NIL_ID, { action: "decline" });

    expect(res.status).toBe(404);
  });

  test("returns 404 when the id isn't a uuid", async () => {
    const res = await respond(token, "not-a-uuid", { action: "accept" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /friends/:id", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).delete(`/friends/${NIL_ID}`);

    expect(res.status).toBe(401);
  });

  test("returns 404 for an id that matches nothing", async () => {
    const res = await removeFriendship(token, NIL_ID);

    expect(res.status).toBe(404);
  });

  test("returns 404 when the id isn't a uuid", async () => {
    const res = await removeFriendship(token, "not-a-uuid");

    expect(res.status).toBe(404);
  });
});

// needs TEST_USER2_EMAIL / TEST_USER2_PASSWORD in server/.env
describe.skipIf(!process.env.TEST_USER2_EMAIL)("friends between two users", () => {
  let otherToken: string;
  let otherId: string;
  let otherName: string;
  let friendshipId: string;
  let otherSubjectId: string; //the other user's study days: 2022-02-07, 08 and 09, unshared

  async function deleteFriendshipBetweenUs() {
    await pool.query(
      `DELETE FROM friendships
      WHERE (requester_id = $1 AND addressee_id = $2)
        OR (requester_id = $2 AND addressee_id = $1)`,
      [userId, otherId],
    );
  }

  // the status `as` sees for `targetId` when searching `name`
  async function statusOf(as: string, name: string, targetId: string) {
    const res = await search(as, name.slice(0, 50));
    const user = res.body.users.find((u: { id: string }) => u.id === targetId);
    return user?.status;
  }

  beforeAll(async () => {
    ({ token: otherToken, userId: otherId } = await getTestToken(2));
    otherName = await getName(otherToken);

    //a leftover friendship from a crashed run would make the first request 409
    await deleteFriendshipBetweenUs();

    const subject = await request(app)
      .post("/subjects")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ name: "Friends Test Subject" });
    expect(subject.status).toBe(201);
    otherSubjectId = subject.body.subject.id;
    const topic = await request(app)
      .post("/topics")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ subject_id: otherSubjectId, name: "Friends Topic", estimated_hours: 1 });
    for (const day of ["2022-02-07", "2022-02-08", "2022-02-09"]) {
      const session = await request(app)
        .post("/sessions")
        .set("Authorization", `Bearer ${otherToken}`)
        .send({
          topic_id: topic.body.topic.id,
          started_at: `${day}T09:00:00.000Z`,
          ended_at: `${day}T10:00:00.000Z`,
          local_date: day,
          is_shared: false,
        });
      expect(session.status).toBe(201);
    }
  });

  afterAll(async () => {
    await deleteFriendshipBetweenUs();
    //deleting the subject also deletes its topics and sessions (on delete cascade)
    await pool.query("DELETE FROM subjects WHERE id = $1 AND user_id = $2", [
      otherSubjectId,
      otherId,
    ]);
  });

  test("search shows null status between strangers", async () => {
    expect(await statusOf(token, otherName, otherId)).toBeNull();
  });

  test("sends a request that shows as outgoing for the sender and incoming for the addressee", async () => {
    const res = await sendRequest(token, { user_id: otherId });

    expect(res.status).toBe(201);
    expect(res.body.request).toMatchObject({
      user_id: otherId,
      name: otherName,
    });
    friendshipId = res.body.request.friendship_id;

    const mine = await getLists(token);
    const theirs = await getLists(otherToken);

    expect(friendshipIds(mine.body.outgoing)).toContain(friendshipId);
    expect(friendshipIds(mine.body.incoming)).not.toContain(friendshipId);
    expect(friendshipIds(theirs.body.incoming)).toContain(friendshipId);
    expect(friendshipIds(theirs.body.outgoing)).not.toContain(friendshipId);

    const incoming = theirs.body.incoming.find(
      (r: { friendship_id: string }) => r.friendship_id === friendshipId,
    );
    expect(Object.keys(incoming).sort()).toEqual([
      "created_at",
      "friendship_id",
      "name",
      "user_id",
    ]);
    expect(incoming.user_id).toBe(userId);
  });

  test("search shows outgoing to the sender and incoming to the addressee", async () => {
    expect(await statusOf(token, otherName, otherId)).toBe("outgoing");
    expect(await statusOf(otherToken, userName, userId)).toBe("incoming");
  });

  test("rejects a duplicate request in the same direction", async () => {
    const res = await sendRequest(token, { user_id: otherId });

    expect(res.status).toBe(409);
  });

  test("rejects a duplicate request in the reverse direction", async () => {
    const res = await sendRequest(otherToken, { user_id: userId });

    expect(res.status).toBe(409);
  });

  test("the sender can't accept their own request", async () => {
    const res = await respond(token, friendshipId, { action: "accept" });

    expect(res.status).toBe(404);
  });

  test("the sender can't decline their own request", async () => {
    const res = await respond(token, friendshipId, { action: "decline" });

    expect(res.status).toBe(404);
  });

  test("the addressee accepts, and both see each other as friends", async () => {
    const res = await respond(otherToken, friendshipId, { action: "accept" });

    expect(res.status).toBe(200);
    expect(res.body.friend).toMatchObject({
      friendship_id: friendshipId,
      user_id: userId,
      name: userName,
    });
    expect(res.body.friend.since).toEqual(expect.any(String));

    const mine = await getLists(token);
    const theirs = await getLists(otherToken);

    expect(friendshipIds(mine.body.friends)).toContain(friendshipId);
    expect(friendshipIds(theirs.body.friends)).toContain(friendshipId);
    expect(friendshipIds(mine.body.outgoing)).not.toContain(friendshipId);
    expect(friendshipIds(theirs.body.incoming)).not.toContain(friendshipId);

    const friend = mine.body.friends.find(
      (f: { friendship_id: string }) => f.friendship_id === friendshipId,
    );
    expect(Object.keys(friend).sort()).toEqual([
      "friendship_id",
      "name",
      "since",
      "streak",
      "user_id",
    ]);
    expect(friend.user_id).toBe(otherId);
    expect(friend.streak).toBeNull();
  });

  // exact streak values are checked in progress.test.ts (findCurrentStreaks)
  test("streak is the friend's current streak when today is sent", async () => {
    const res = await getLists(token, serverToday);
    const friend = res.body.friends.find(
      (f: { user_id: string }) => f.user_id === otherId,
    );

    expect(res.status).toBe(200);
    expect(friend.streak).toEqual(expect.any(Number));
  });

  test("search shows friends to both sides", async () => {
    expect(await statusOf(token, otherName, otherId)).toBe("friends");
    expect(await statusOf(otherToken, userName, userId)).toBe("friends");
  });

  test("an accepted request can't be accepted again", async () => {
    const res = await respond(otherToken, friendshipId, { action: "accept" });

    expect(res.status).toBe(404);
  });

  test("an accepted friendship can't be declined", async () => {
    const res = await respond(otherToken, friendshipId, { action: "decline" });

    expect(res.status).toBe(404);
  });

  test("either friend can unfriend, then 404s when it's deleted again", async () => {
    const first = await removeFriendship(otherToken, friendshipId);
    expect(first.status).toBe(204);

    const second = await removeFriendship(token, friendshipId);
    expect(second.status).toBe(404);

    const mine = await getLists(token);
    expect(friendshipIds(mine.body.friends)).not.toContain(friendshipId);
  });

  test("a declined request leaves both lists and shows no status in search", async () => {
    const sent = await sendRequest(token, { user_id: otherId });
    expect(sent.status).toBe(201);
    const declinedId = sent.body.request.friendship_id;

    const res = await respond(otherToken, declinedId, { action: "decline" });
    expect(res.status).toBe(204);

    const mine = await getLists(token);
    const theirs = await getLists(otherToken);
    expect(friendshipIds(mine.body.outgoing)).not.toContain(declinedId);
    expect(friendshipIds(theirs.body.incoming)).not.toContain(declinedId);
    expect(friendshipIds(mine.body.friends)).not.toContain(declinedId);
    expect(friendshipIds(theirs.body.friends)).not.toContain(declinedId);
    //null for both sides, so the decline isn't revealed
    expect(await statusOf(token, otherName, otherId)).toBeNull();
    expect(await statusOf(otherToken, userName, userId)).toBeNull();
  });

  test("the declined requester can't re-send, and gets the same 409 as a duplicate", async () => {
    const res = await sendRequest(token, { user_id: otherId });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Friendship already exists" });
  });

  test("the declined requester can't delete the declined row to skip the cooldown", async () => {
    const row = await pool.query(
      `SELECT id FROM friendships WHERE requester_id = $1 AND addressee_id = $2`,
      [userId, otherId],
    );

    const res = await removeFriendship(token, row.rows[0].id);

    expect(res.status).toBe(404);
    expect((await sendRequest(token, { user_id: otherId })).status).toBe(409);
  });

  test("the decliner can send a request back right away", async () => {
    const res = await sendRequest(otherToken, { user_id: userId });

    expect(res.status).toBe(201);
    const mine = await getLists(token);
    expect(friendshipIds(mine.body.incoming)).toContain(
      res.body.request.friendship_id,
    );

    //put the pair back to free for the next tests
    await deleteFriendshipBetweenUs();
  });

  test("the requester can re-send once the 30 day cooldown has passed", async () => {
    const sent = await sendRequest(token, { user_id: otherId });
    expect(sent.status).toBe(201);
    await respond(otherToken, sent.body.request.friendship_id, {
      action: "decline",
    });
    await pool.query(
      `UPDATE friendships SET responded_at = now() - interval '31 days'
      WHERE id = $1`,
      [sent.body.request.friendship_id],
    );

    const again = await sendRequest(token, { user_id: otherId });

    expect(again.status).toBe(201);
    const theirs = await getLists(otherToken);
    expect(friendshipIds(theirs.body.incoming)).toContain(
      again.body.request.friendship_id,
    );
    await deleteFriendshipBetweenUs();
  });

  test("the sender can cancel an outgoing request", async () => {
    const sent = await sendRequest(token, { user_id: otherId });
    expect(sent.status).toBe(201);
    const cancelledId = sent.body.request.friendship_id;

    const res = await removeFriendship(token, cancelledId);
    expect(res.status).toBe(204);

    const theirs = await getLists(otherToken);
    expect(friendshipIds(theirs.body.incoming)).not.toContain(cancelledId);

    //the pair is free again, so a fresh request isn't a 409
    const again = await sendRequest(otherToken, { user_id: userId });
    expect(again.status).toBe(201);
  });
});
