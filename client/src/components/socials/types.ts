// the shapes the friends and feed endpoints send, derived from the server contract so they can't drift
// (dates arrive as ISO strings: Json<> does that conversion)
import type {
  FeedResponse,
  FriendRequestResponse,
  FriendsResponse,
  Json,
  SearchResponse,
} from "../../../../server/src/contract/api";

export type { FriendStatus, ReactionType } from "../../../../server/src/contract/api";

export type SearchUser = Json<SearchResponse>["users"][number];

// streak is null when GET /friends had no ?today=
export type Friend = Json<FriendsResponse>["friends"][number];

export type FriendRequest = Json<FriendRequestResponse>["request"];

export type FriendLists = Json<FriendsResponse>;

// proof_url is a signed link, good for an hour; user_streak is null when GET /feed had no ?today=
export type Post = Json<FeedResponse>["posts"][number];
