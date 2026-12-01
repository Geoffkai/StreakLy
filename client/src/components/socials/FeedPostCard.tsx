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
  onReact: (post: Post, type: ReactionType) => void;
};

export default function FeedPostCard({ post, onReact }: Props) {
  return (
    <li className="p-3.5">
      <div className="mb-2.5 flex items-center gap-3">
        <Avatar name={post.user_name} />
        <div className="min-w-0 flex-1">
          <b className="block text-[15px] break-words">{post.user_name}</b>
          <span className="text-[13px] font-[550] text-ink-3">
            {timeAgo(post)}
          </span>
        </div>
      </div>
      <p className="mb-2.5 text-[14.5px] text-ink-2">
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
          className="mb-2.5 aspect-16/10 w-full rounded-[14px] border border-line bg-paper object-cover"
        />
      )}
      <ReactionBar post={post} onReact={onReact} />
    </li>
  );
}
