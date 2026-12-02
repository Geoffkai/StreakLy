// shapes returned by server/src/friends and server/src/feed (dates arrive as ISO strings)

export type FriendStatus = "friends" | "outgoing" | "incoming" | null;

export type SearchUser = { id: string; name: string; status: FriendStatus };

export type Friend = {
  friendship_id: string;
  user_id: string;
  name: string;
  since: string;
  streak: number | null; // null when GET /friends had no ?today=
};

export type FriendRequest = {
  friendship_id: string;
  user_id: string;
  name: string;
  created_at: string;
};

export type FriendLists = {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};

export type ReactionType = "fire" | "clap" | "heart";

export type Post = {
  id: string;
  user_id: string;
  user_name: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  duration_seconds: number;
  started_at: string;
  local_date: string;
  reactions: Record<ReactionType, number>;
  my_reaction: ReactionType | null;
  proof_url: string | null; // signed link, good for an hour
  user_streak: number | null; // null when GET /feed had no ?today=
};
