// the single source of truth for every 2xx JSON body the api sends.
// no imports and no runtime code on purpose: the client imports this file
// with `import type`, so it must never drag in pg, express or anything server-only.
// row types keep the server's real runtime types (e.g. Date); wrap them in Json<> for the wire shape.

/** What res.json does to a value: a Date becomes an ISO string, the rest is unchanged. */
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

/** The body of every 4xx/5xx; only the 500 handler adds `ok: false`. */
export type ErrorBody = { message: string; ok?: false };

// subjects: `user_id` is deliberately left out
export type Subject = {
  id: string;
  name: string;
  is_archived: boolean;
  units: number | null;
  exam_date: string | null; // YYYY-MM-DD
};

// topics
export type Topic = {
  id: string;
  subject_id: string;
  name: string;
  estimated_hours: number;
  is_archived: boolean;
  study_url: string | null; // the student's web link to their notes, http(s) only
};

// sessions
export type Session = {
  id: string;
  topic_id: string;
  started_at: Date;
  ended_at: Date;
  duration_seconds: number;
  local_date: string;
  is_shared: boolean;
  proof_image_path: string | null;
};

// history rows also carry names, so the UI doesn't need extra requests
export type SessionWithNames = Session & {
  topic_name: string;
  subject_id: string;
  subject_name: string;
};

// withProofUrls swaps the private storage path for a signed link
type WithProofUrl<T extends { proof_image_path: string | null }> = Omit<
  T,
  "proof_image_path"
> & { proof_url: string | null };

export type SessionView = WithProofUrl<Session>;
export type SessionWithNamesView = WithProofUrl<SessionWithNames>;

// progress
export type Streak = {
  current: number;
  longest: number;
  studied_today: boolean;
  spare_days: string[]; // missed days the current streak carries over, YYYY-MM-DD, oldest first
};

export type CalendarDay = {
  date: string;
  total_seconds: number;
};

export type TopicProgress = {
  topic_id: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  estimated_hours: number;
  actual_seconds: number;
  units: number | null; // the subject's
  exam_date: string | null; // the subject's, YYYY-MM-DD
  last_studied: string | null; // latest session's local_date
  study_url: string | null; // the topic's
  // the note for next time and when it was written; both null once a later session has started
  next_note: string | null;
  next_note_at: Date | null;
};

export type TopicNote = Pick<TopicProgress, "next_note" | "next_note_at">;

// reports
export type SubjectTotal = {
  subject_id: string;
  subject_name: string;
  total_seconds: number;
};

export type WeeklyReport = {
  from: string;
  to: string;
  total_seconds: number;
  days_studied: number;
  session_count: number;
  subjects: SubjectTotal[];
};

export type TrendTopic = {
  topic_id: string;
  topic_name: string;
  created_at: Date;
  is_archived: boolean;
  estimated_seconds: number;
  actual_seconds: number;
};

export type TrendSubject = {
  subject_id: string;
  subject_name: string;
  topics: TrendTopic[];
};

// plans
export type PlanItem = {
  topic_id: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  estimated_hours: number;
};

export type Plan = {
  date: string;
  items: PlanItem[];
  total_estimated_hours: number;
};

// friends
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

// null when the client sent no `today`
export type FriendWithStreak = Friend & { streak: number | null };

// feed
export type ReactionType = "fire" | "clap" | "heart";

export type Post = {
  id: string;
  user_id: string;
  user_name: string;
  topic_name: string;
  subject_id: string;
  subject_name: string;
  duration_seconds: number;
  started_at: Date;
  local_date: string;
  reactions: Record<ReactionType, number>;
  my_reaction: ReactionType | null;
  proof_image_path: string | null;
};

export type FeedPost = WithProofUrl<Post> & { user_streak: number | null };

export type Reaction = {
  session_id: string;
  type: ReactionType;
};

// profile
export type Profile = {
  name: string;
  created_at: Date;
  total_seconds: number;
  session_count: number;
  subject_count: number;
  friend_count: number;
  study_time: string | null; // in their own words, e.g. "After dinner, at my desk"
};

// storage slot for a proof photo: the browser PUTs to it directly
export type ProofUpload = { path: string; token: string };

// one type per 2xx body (204s have none)
export type SubjectsResponse = { subjects: Subject[] };
export type SubjectResponse = { subject: Subject };
// what the user already had under a course's name (ignoring case) when they checked the import list
export type SubjectMatch = "new" | "active" | "archived";
export type ImportSubjectsResponse = { created: number; updated: number };

export type TopicsResponse = { topics: Topic[] };
export type TopicResponse = { topic: Topic };
export type TopicNoteResponse = { note: TopicNote };

export type SessionsResponse = { sessions: SessionWithNamesView[] };
export type SessionResponse = { session: SessionView };
export type ProofUploadResponse = { upload: ProofUpload };

export type StreakResponse = { streak: Streak };
export type CalendarResponse = { days: CalendarDay[] };
export type TopicProgressResponse = { topics: TopicProgress[] };

export type WeeklyReportResponse = { report: WeeklyReport };
export type EstimationTrendResponse = { subjects: TrendSubject[] };

export type PlanResponse = { plan: Plan };
export type PlanItemResponse = { item: PlanItem };

export type SearchResponse = { users: SearchResult[] };
export type FriendsResponse = {
  friends: FriendWithStreak[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};
export type FriendRequestResponse = { request: FriendRequest };
export type FriendResponse = { friend: Friend };

export type FeedResponse = { posts: FeedPost[] };
export type ReactionResponse = { reaction: Reaction };

export type ProfileResponse = { profile: Profile };
export type RenameProfileResponse = { profile: { name: string } };
export type StudyTimeResponse = { profile: { study_time: string | null } };
