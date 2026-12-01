import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { ALERT, BTN_QUIET, HEADING } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import FeedPostCard from "./FeedPostCard";
import type { Post, ReactionType } from "./types";

// the post as it looks after my reaction changes to `next` (null = removed)
function withReaction(post: Post, next: ReactionType | null): Post {
  const reactions = { ...post.reactions };
  if (post.my_reaction) reactions[post.my_reaction] -= 1;
  if (next) reactions[next] += 1;
  return { ...post, reactions, my_reaction: next };
}

type Props = { hasFriends: boolean; onFindFriends: () => void };

export default function FeedList({ hasFriends, onFindFriends }: Props) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(""); // the feed itself failed: no empty state then
  const [error, setError] = useState(""); // a reaction failed: the posts stay
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to run the load again
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch("/feed");
        setPosts(data.posts);
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load the feed",
        );
      }
      setLoading(false);
    }
    load();
  }, [attempt]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(attempt + 1);
    headingRef.current?.focus(); // the Try again button is about to disappear
  }

  function replacePost(updated: Post) {
    // functional update: the request finishes later, when `posts` may be stale
    setPosts((current) =>
      current.map((p) => (p.id === updated.id ? updated : p)),
    );
  }

  // tapping my current reaction removes it, tapping another one switches to it
  async function handleReact(post: Post, type: ReactionType) {
    setError("");
    const removing = post.my_reaction === type;
    replacePost(withReaction(post, removing ? null : type));
    try {
      if (removing) {
        await apiFetch(`/feed/${post.id}/reaction`, { method: "DELETE" });
      } else {
        await apiFetch(`/feed/${post.id}/reaction`, {
          method: "PUT",
          body: JSON.stringify({ type }),
        });
      }
    } catch (error) {
      replacePost(post); // roll back to what the server still has
      setError(
        error instanceof Error ? error.message : "Could not save your reaction",
      );
    }
  }

  return (
    <section aria-labelledby="feed-h">
      <h2
        id="feed-h"
        ref={headingRef}
        tabIndex={-1}
        className={`mb-2.5 text-[17px] leading-[1.08] ${HEADING}`}
      >
        Friends' activity
      </h2>

      {loadError && (
        <div className="mb-3 flex flex-col items-start gap-2">
          <p role="alert" className={`w-full ${ALERT}`}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={BTN_QUIET}>
            Try again
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className={`mb-3 ${ALERT}`}>
          {error}
        </p>
      )}

      {loading && (
        <p className="text-[13px] font-[550] text-ink-3">Loading…</p>
      )}

      {!loading && !loadError && posts.length === 0 &&
        (hasFriends ? (
          <EmptyState title="No shared sessions yet">
            Your friends haven't shared a session yet.
          </EmptyState>
        ) : (
          <EmptyState
            title="No shared sessions yet"
            action={
              <button
                type="button"
                onClick={onFindFriends}
                className={BTN_QUIET}
              >
                Find friends
              </button>
            }
          >
            Add friends to see their study sessions.
          </EmptyState>
        ))}

      {posts.length > 0 && (
        <ul className="divide-y divide-line rounded-[20px] border border-line bg-sheet">
          {posts.map((post) => (
            <FeedPostCard key={post.id} post={post} onReact={handleReact} />
          ))}
        </ul>
      )}
    </section>
  );
}
