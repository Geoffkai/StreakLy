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
      ON ((f.requester_id = $2 AND f.addressee_id = p.id)
        OR (f.addressee_id = $2 AND f.requester_id = p.id))
      AND f.status <> 'declined'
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
    WHERE $1 IN (f.requester_id, f.addressee_id) AND f.status <> 'declined'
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

// a duplicate in either direction hits the friendships_one_per_pair index. The upsert
// only revives a declined row: when the decliner sends, or 30 days after the decline.
// Any other conflict returns no row (undefined), which the controller reports as 409.
// A race between two inserts can still raise 23505; an unknown addressee fails the
// profiles foreign key (23503)
export async function createRequest(
  addresseeId: string,
  userId: string,
): Promise<FriendRequest | undefined> {
  const result = await pool.query<FriendRequest>(
    `WITH f AS (
      INSERT INTO friendships (requester_id, addressee_id)
      VALUES ($2, $1)
      ON CONFLICT ((least(requester_id, addressee_id)), (greatest(requester_id, addressee_id)))
      DO UPDATE SET
        requester_id = EXCLUDED.requester_id,
        addressee_id = EXCLUDED.addressee_id,
        status = 'pending',
        created_at = now(),
        responded_at = null
      WHERE friendships.status = 'declined'
        AND (friendships.addressee_id = EXCLUDED.requester_id
          OR friendships.responded_at < now() - interval '30 days')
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

// the row stays as 'declined' so the requester can't re-send straight away
export async function declineRequest(
  friendshipId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `UPDATE friendships
    SET status = 'declined', responded_at = now()
    WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
    RETURNING id`,
    [friendshipId, userId],
  );

  return result.rows[0] !== undefined;
}

// either side may remove it: unfriend, or cancel an outgoing request.
// declined rows are off limits, or the requester could delete the cooldown
export async function deleteFriendship(
  friendshipId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM friendships
    WHERE id = $1 AND $2 IN (requester_id, addressee_id) AND status <> 'declined'
    RETURNING id`,
    [friendshipId, userId],
  );

  return result.rows[0] !== undefined;
}
