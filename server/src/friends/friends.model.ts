import { pool } from "../config/db";

export type FriendStatus = "friends" | "outgoing" | "incoming" | null;

export type SearchResult = {
  id: string;
  name: string;
  status: FriendStatus;
};

export type Friend = {
  friendship_id: string;
  user_id: string;
  name: string;
  since: Date;
};

export type FriendRequest = {
  friendship_id: string;
  user_id: string;
  name: string;
  created_at: Date;
};

export type FriendLists = {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};

// `pattern` arrives already escaped and wrapped in %...%; '\\' in JS is one backslash in SQL
export async function searchProfiles(
  pattern: string,
  userId: string,
): Promise<SearchResult[]> {
  const result = await pool.query<SearchResult>(
    `SELECT p.id, p.name,
      CASE
        WHEN f.status = 'accepted' THEN 'friends'
        WHEN f.requester_id = $2 THEN 'outgoing'
        WHEN f.addressee_id = $2 THEN 'incoming'
      END AS status
    FROM profiles p
    LEFT JOIN friendships f
      ON (f.requester_id = $2 AND f.addressee_id = p.id)
      OR (f.addressee_id = $2 AND f.requester_id = p.id)
    WHERE p.id <> $2 AND p.name ILIKE $1 ESCAPE '\\'
    ORDER BY p.name, p.id
    LIMIT 10`,
    [pattern, userId],
  );

  return result.rows;
}

type FriendshipRow = {
  friendship_id: string;
  user_id: string;
  name: string;
  created_at: Date;
  responded_at: Date; // null while pending, but only read for accepted rows
  kind: "friends" | "outgoing" | "incoming";
};

// one query for all three lists; the CASE picks the other person in each row
export async function findFriendships(userId: string): Promise<FriendLists> {
  const result = await pool.query<FriendshipRow>(
    `SELECT f.id AS friendship_id, p.id AS user_id, p.name, f.created_at, f.responded_at,
      CASE
        WHEN f.status = 'accepted' THEN 'friends'
        WHEN f.requester_id = $1 THEN 'outgoing'
        ELSE 'incoming'
      END AS kind
    FROM friendships f
    JOIN profiles p
      ON p.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
    WHERE $1 IN (f.requester_id, f.addressee_id)
    ORDER BY p.name`,
    [userId],
  );

  const lists: FriendLists = { friends: [], incoming: [], outgoing: [] };
  for (const r of result.rows) {
    if (r.kind === "friends") {
      lists.friends.push({
        friendship_id: r.friendship_id,
        user_id: r.user_id,
        name: r.name,
        since: r.responded_at,
      });
    } else {
      lists[r.kind].push({
        friendship_id: r.friendship_id,
        user_id: r.user_id,
        name: r.name,
        created_at: r.created_at,
      });
    }
  }

  return lists;
}

// duplicates in either direction hit the friendships_one_per_pair index (23505);
// an unknown addressee fails the profiles foreign key (23503)
export async function createRequest(
  addresseeId: string,
  userId: string,
): Promise<FriendRequest | undefined> {
  const result = await pool.query<FriendRequest>(
    `WITH f AS (
      INSERT INTO friendships (requester_id, addressee_id)
      VALUES ($2, $1)
      RETURNING id, addressee_id, created_at
    )
    SELECT f.id AS friendship_id, p.id AS user_id, p.name, f.created_at
    FROM f
    JOIN profiles p ON p.id = f.addressee_id`,
    [addresseeId, userId],
  );

  return result.rows[0];
}

// only the addressee of a still-pending request matches
export async function acceptRequest(
  friendshipId: string,
  userId: string,
): Promise<Friend | undefined> {
  const result = await pool.query<Friend>(
    `WITH f AS (
      UPDATE friendships
      SET status = 'accepted', responded_at = now()
      WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
      RETURNING id, requester_id, responded_at
    )
    SELECT f.id AS friendship_id, p.id AS user_id, p.name, f.responded_at AS since
    FROM f
    JOIN profiles p ON p.id = f.requester_id`,
    [friendshipId, userId],
  );

  return result.rows[0];
}

export async function declineRequest(
  friendshipId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM friendships
    WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
    RETURNING id`,
    [friendshipId, userId],
  );

  return result.rows[0] !== undefined;
}

// either side may remove it: unfriend, or cancel an outgoing request
export async function deleteFriendship(
  friendshipId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM friendships
    WHERE id = $1 AND $2 IN (requester_id, addressee_id)
    RETURNING id`,
    [friendshipId, userId],
  );

  return result.rows[0] !== undefined;
}
