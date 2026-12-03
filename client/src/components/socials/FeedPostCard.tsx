import { formatDuration } from "../../lib/dates";
import Avatar from "./Avatar";
import ReactionBar from "./ReactionBar";
import type { Post, ReactionType } from "./types";

// "Just now", "40m ago", "5h ago", then the day it happened ("Nov 28")
function timeAgo(post: Post): string {
  const endedAt =
    new Date(post.started_at).getTime() + post.duration_seconds * 1000;
  const minutes = Math.floor((Date.now() - endedAt) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  // "T00:00" makes the date parse as local midnight, not UTC
  return new Date(`${post.local_date}T00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

type Props = {
  post: Post;
  showStreak: boolean; // only on the friend's newest post, so an old post doesn't look like it carried today's streak
  pending: boolean; // a reaction request for this post is in flight
  onReact: (post: Post, type: ReactionType) => void;
};

export default function FeedPostCard({ post, showStreak, pending, onReact }: Props) {
  return (
    // the list is one sheet with dividers (Ember .post + .post), so a post only brings its padding
    <li className="p-4">
      <div className="mb-3 flex items-center gap-3">
        <Avatar name={post.user_name} userId={post.user_id} />
        <div className="min-w-0 flex-1">
          {/* the chip sits next to the name and drops under it when the name is long */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="min-w-0 text-[15px] break-words">{post.user_name}</b>
            {showStreak && (post.user_streak ?? 0) > 0 && (
              // a lit square, not the flame: the flame belongs to your own streak on Today
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ember-wash px-2 py-0.5 text-[12px] font-bold text-ember-ink">
                <i aria-hidden className="size-2 rounded-[25%] bg-ember" />
                {post.user_streak}-day streak
              </span>
            )}
          </div>
          <span className="text-[13px] font-[550] text-ink-3">
            {timeAgo(post)}
          </span>
        </div>
      </div>
      <p className="mb-3 text-[15px] break-words text-ink-2">
        {/* plain prose: no subject dot inside a sentence */}
        Studied <b className="text-ink">{post.topic_name}</b> in{" "}
        {post.subject_name} for{" "}
        <b className="whitespace-nowrap text-ink">
          {formatDuration(post.duration_seconds)}
        </b>
      </p>
      {post.proof_url && (
        // signed links expire after an hour: hide a stale one instead of a broken icon (key remounts it for a new link)
        <img
          key={post.proof_url}
          src={post.proof_url}
          alt={`Proof photo for ${post.topic_name}`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
          className="mb-3 aspect-16/10 w-full rounded-[14px] border border-line bg-paper object-cover"
        />
      )}
      <ReactionBar post={post} pending={pending} onReact={onReact} />
    </li>
  );
}
