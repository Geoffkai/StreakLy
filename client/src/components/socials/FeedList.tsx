import { useEffect, useRef, useState } from "react";
import { apiFetch, cachedGet } from "../../lib/api";
import type { FeedResponse, Json, ReactionResponse } from "../../../../server/src/contract/api";
import { localToday } from "../../lib/dates";
import { saveCount } from "../../lib/listCount";
import { ALERT, BTN_QUIET, FADE_IN, HEADING, SHEET, STALE } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import FeedPostCard from "./FeedPostCard";
import { FeedSkeleton } from "./Skeletons";
import type { Post, ReactionType } from "./types";

// the post as it looks after my reaction changes to `next` (null = removed)
function withReaction(post: Post, next: ReactionType | null): Post {
  const reactions = { ...post.reactions };
  if (post.my_reaction) reactions[post.my_reaction] -= 1;
  if (next) reactions[next] += 1;
  return { ...post, reactions, my_reaction: next };
}

type Props = {
  hasFriends: boolean;
  onFindFriends: () => void;
  refreshKey: number; // bumped after a friend change: reload in place, keeping the old posts meanwhile
  listsFailed: boolean; // the page already shows a failure alert and Try again, so the feed skips its own
};

export default function FeedList({ hasFriends, onFindFriends, refreshKey, listsFailed }: Props) {
  const cached = cachedGet<Json<FeedResponse>>(`/feed?today=${localToday()}`);
  const [posts, setPosts] = useState<Post[]>(cached?.posts ?? []);
  const [loading, setLoading] = useState(!cached); // cached: no skeleton, a silent refresh
  const [loadedKey, setLoadedKey] = useState(refreshKey); // the refreshKey the shown posts belong to
  const [pending, setPending] = useState<Set<string>>(new Set()); // posts with a reaction request in flight
  const [loadError, setLoadError] = useState(""); // the feed itself failed: no empty state then
  const [error, setError] = useState(""); // a reaction failed: the posts stay
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to run the load again
  const [cachedAtStart] = useState(cached !== undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const writes = useRef(0); // bumped when a reaction starts and ends: a reply read meanwhile may predate it

  useEffect(() => {
    let ignore = false; // a newer refresh started: drop this reply
    async function load() {
      const writesAtStart = writes.current;
      try {
        // today: the server counts each friend's streak from my calendar day
        const data = await apiFetch<Json<FeedResponse>>(`/feed?today=${localToday()}`);
        if (ignore) return;
        if (writes.current !== writesAtStart) {
          setAttempt((a) => a + 1); // a reaction changed meanwhile: this reply would undo it, so read again
          return;
        }
        setPosts(data.posts);
        setLoadError(""); // the page's Try again reloads through refreshKey, not retry()
        saveCount("feed", data.posts.length);
      } catch (error) {
        if (ignore) return;
        // a failed silent refresh keeps the posts on screen
        if (!(attempt === 0 && cachedAtStart)) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load the feed",
          );
        }
      }
      setLoading(false);
      setLoadedKey(refreshKey);
    }
    load();
    return () => {
      ignore = true;
    };
  }, [attempt, refreshKey, cachedAtStart]);

  const refreshing = loadedKey !== refreshKey;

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
  function setPostPending(id: string, on: boolean) {
    setPending((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleReact(post: Post, type: ReactionType) {
    // one request per post at a time, so a quick second tap can't race the first
    if (pending.has(post.id)) return;
    setPostPending(post.id, true);
    writes.current++;
    setError("");
    const removing = post.my_reaction === type;
    replacePost(withReaction(post, removing ? null : type));
    try {
      if (removing) {
        await apiFetch<null>(`/feed/${post.id}/reaction`, { method: "DELETE" });
      } else {
        await apiFetch<Json<ReactionResponse>>(`/feed/${post.id}/reaction`, {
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
    writes.current++;
    setPostPending(post.id, false);
  }

  // posts arrive newest first, so a friend's first post here is their newest: only it shows today's streak
  const newestPostIds = new Set<string>();
  const seenUsers = new Set<string>();
  for (const post of posts) {
    if (seenUsers.has(post.user_id)) continue;
    seenUsers.add(post.user_id);
    newestPostIds.add(post.id);
  }

  return (
    <section
      aria-labelledby="feed-h"
      aria-busy={refreshing || undefined}
      className={refreshing ? STALE : undefined}
    >
      <h2
        id="feed-h"
        ref={headingRef}
        tabIndex={-1}
        className={`mb-3 text-[18px] leading-tight ${HEADING}`}
      >
        Friends' activity
      </h2>

      {/* !refreshing: after the page's Try again, wait for the feed's own reply before showing its alert */}
      {loadError && !listsFailed && !refreshing && (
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

      {loading && <FeedSkeleton hasFriends={hasFriends} />}

      {!loading && !loadError && posts.length === 0 && (
        <div className={FADE_IN}>
          {hasFriends ? (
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
          )}
        </div>
      )}

      {!loading && posts.length > 0 && (
        <ul className={`${SHEET} divide-y divide-line ${FADE_IN}`}>
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              showStreak={newestPostIds.has(post.id)}
              pending={pending.has(post.id)}
              onReact={handleReact}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
