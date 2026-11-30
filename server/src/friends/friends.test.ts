import { describe, test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { getTestToken } from "../test/getTestToken";
import { pool } from "../config/db";

const NIL_ID = "00000000-0000-0000-0000-000000000000"; // a valid uuid that matches nothing

let token: string;
let userId: string;
let userName: string;

function search(as: string, q: string) {
  return request(app)
    .get("/friends/search")
    .query({ q })
    .set("Authorization", `Bearer ${as}`);
}

function getLists(as: string) {
  return request(app).get("/friends").set("Authorization", `Bearer ${as}`);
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
  });

  afterAll(async () => {
    await deleteFriendshipBetweenUs();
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
      "user_id",
    ]);
    expect(friend.user_id).toBe(otherId);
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

  test("the addressee can decline, which removes the request", async () => {
    const sent = await sendRequest(token, { user_id: otherId });
    expect(sent.status).toBe(201);
    const declinedId = sent.body.request.friendship_id;

    const res = await respond(otherToken, declinedId, { action: "decline" });
    expect(res.status).toBe(204);

    const mine = await getLists(token);
    const theirs = await getLists(otherToken);
    expect(friendshipIds(mine.body.outgoing)).not.toContain(declinedId);
    expect(friendshipIds(theirs.body.incoming)).not.toContain(declinedId);
    expect(await statusOf(token, otherName, otherId)).toBeNull();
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
