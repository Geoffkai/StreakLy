import { useEffect, useRef, useState } from "react";
import { LockSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import { apiFetch, cachedGet } from "../lib/api";
import type { FriendRequestResponse, FriendResponse, FriendsResponse, Json } from "../../../server/src/contract/api";
import { localToday } from "../lib/dates";
import { saveCount } from "../lib/listCount";
import { ALERT, BTN_QUIET, BTN_TINT, FADE_IN, PAGE_TITLE } from "../components/ui/classes";
import FriendSearch from "../components/socials/FriendSearch";
import RequestList from "../components/socials/RequestList";
import FriendList from "../components/socials/FriendList";
import FeedList from "../components/socials/FeedList";
import { FriendsSkeleton } from "../components/socials/Skeletons";
import type { FriendLists, FriendRequest } from "../components/socials/types";

type Row = { friendship_id: string };

function without<T extends Row>(list: T[], friendshipId: string) {
  return list.filter((row) => row.friendship_id !== friendshipId);
}

// puts one friendship back where it was before a failed action, leaving any other change in flight alone
function putBack<T extends Row>(current: T[], before: T[], friendshipId: string) {
  const rest = without(current, friendshipId);
  const index = before.findIndex((row) => row.friendship_id === friendshipId);
  if (index === -1) return rest;
  return [...rest.slice(0, index), before[index], ...rest.slice(index)];
}

// row counts for the next visit's skeleton
function saveCounts(data: FriendLists) {
  saveCount("friends", data.friends.length);
  saveCount("incoming", data.incoming.length);
  saveCount("outgoing", data.outgoing.length);
}

function friendsPath() {
  return `/friends?today=${localToday()}`; // today makes the server include each friend's streak
}

/**
 * Socials page at /socials: friends, friend requests and the friends-only feed.
 * Friend actions change the lists at once and are put back if the server refuses.
 */
export default function Socials() {
  const cached = cachedGet<FriendLists>(friendsPath());
  const [lists, setLists] = useState<FriendLists>(
    cached ?? { friends: [], incoming: [], outgoing: [] },
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(!cached); // hides "Friends · 0" until the first load ends
  const [loadError, setLoadError] = useState(""); // /friends failed: no lists then
  const [error, setError] = useState(""); // a friend action failed: the lists stay
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to run the load again
  const [cachedAtStart] = useState(cached !== undefined);
  const [feedRefresh, setFeedRefresh] = useState(0); // bumped after a friend change to reload the feed in place
  const [announcement, setAnnouncement] = useState(""); // read out after Accept / Decline, since the row just vanishes
  const listsLoad = useRef(0); // numbers each /friends load, so an older reply can't overwrite a newer one
  const titleRef = useRef<HTMLHeadingElement>(null);
  const friendsRef = useRef<HTMLElement>(null); // the "Friends · N" row

  useEffect(() => {
    async function load() {
      const id = ++listsLoad.current;
      try {
        const data = await apiFetch<Json<FriendsResponse>>(friendsPath());
        if (id === listsLoad.current) {
          setLists(data);
          saveCounts(data);
        }
      } catch (error) {
        if (attempt === 0 && cachedAtStart) return; // a failed silent refresh keeps the cached lists
        setLoadError(
          error instanceof Error ? error.message : "Could not load friends",
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attempt, cachedAtStart]);

  async function reloadLists() {
    const id = ++listsLoad.current;
    const data = await apiFetch<Json<FriendsResponse>>(friendsPath());
    if (id === listsLoad.current) {
      setLists(data);
      saveCounts(data);
    }
  }

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(attempt + 1);
    setFeedRefresh((key) => key + 1); // this Try again stands in for the feed's own, which hides while the lists failed
    titleRef.current?.focus(); // the Try again button is about to disappear
  }

  // the lists already show the change; this waits for the server and undoes it if the server says no
  async function settle(
    request: Promise<unknown>,
    friendshipId: string,
    before: FriendLists,
    fallback: string,
    feedChanged: boolean,
  ) {
    setError("");
    listsLoad.current += 1; // a reload already in flight may predate this change: drop it
    try {
      await request;
    } catch (error) {
      setLists((current) => ({
        friends: putBack(current.friends, before.friends, friendshipId),
        incoming: putBack(current.incoming, before.incoming, friendshipId),
        outgoing: putBack(current.outgoing, before.outgoing, friendshipId),
      }));
      setError(error instanceof Error ? error.message : fallback);
      return;
    }
    if (feedChanged) setFeedRefresh((key) => key + 1);
    reloadLists().catch(() => {}); // silent: the optimistic lists stand if it fails
  }

  // waits for the server: Cancel needs the friendship id it makes
  async function addFriend(userId: string) {
    setError("");
    let request: FriendRequest;
    try {
      const data = await apiFetch<Json<FriendRequestResponse>>("/friends/requests", {
        method: "POST",
        body: JSON.stringify({ user_id: userId }),
      });
      request = data.request;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not send the request");
      return;
    }
    // the reply is the new outgoing row, so the button reads "Requested" even if the reload below fails
    listsLoad.current += 1; // a reload already in flight predates this request: drop it
    setLists((current) => ({ ...current, outgoing: [...current.outgoing, request] }));
    reloadLists().catch(() => {});
  }

  function respond(friendshipId: string, action: "accept" | "decline") {
    const request = lists.incoming.find((r) => r.friendship_id === friendshipId);
    if (!request) return;
    setAnnouncement(
      action === "accept"
        ? `You and ${request.name} are now friends`
        : `Declined ${request.name}'s request`,
    );
    setLists({
      ...lists,
      incoming: without(lists.incoming, friendshipId),
      // the streak comes with the refetch; until then the row reads "Friends since" today
      friends:
        action === "accept"
          ? [
              ...lists.friends,
              {
                friendship_id: friendshipId,
                user_id: request.user_id,
                name: request.name,
                since: new Date().toISOString(),
                streak: null,
              },
            ]
          : lists.friends,
    });
    settle(
      apiFetch<Json<FriendResponse> | null>(`/friends/requests/${friendshipId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      }),
      friendshipId,
      lists,
      "Could not answer the request",
      action === "accept",
    );
  }

  // cancels an outgoing request or removes a friend: same endpoint
  function removeFriendship(friendshipId: string) {
    setLists({
      friends: without(lists.friends, friendshipId),
      incoming: without(lists.incoming, friendshipId),
      outgoing: without(lists.outgoing, friendshipId),
    });
    settle(
      apiFetch<null>(`/friends/${friendshipId}`, { method: "DELETE" }),
      friendshipId,
      lists,
      "Could not update your friends",
      lists.friends.some((f) => f.friendship_id === friendshipId),
    );
  }

  // the row the user acted on is gone, so focus moves to the friends row instead of <body>
  function thenFocusFriends(action: () => void) {
    action();
    friendsRef.current?.focus();
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6 desk:max-w-[80rem] desk:px-10 desk:pt-10 desk:pb-16 desk:w-full desk:grid desk:grid-cols-12 desk:gap-x-6">
      <title>Socials · StreakLy</title>
      <header className="flex items-center justify-between gap-3 pb-1.5 desk:col-span-12">
        <h1
          ref={titleRef}
          tabIndex={-1}
          className={`min-w-0 ${PAGE_TITLE}`}
        >
          Socials
        </h1>
        <button
          type="button"
          aria-label="Add a friend"
          aria-expanded={searchOpen}
          aria-controls="friend-search"
          onClick={() => setSearchOpen(!searchOpen)}
          // the screen's one start action gets the Brand tint, like the play button on Today
          // desk: the rail's own "Add a friend" button replaces it, next to the panel it opens
          className={`${BTN_TINT} desk:hidden`}
        >
          <UserPlusIcon aria-hidden className="size-5" />
        </button>
      </header>
      <p className="mb-6 flex items-start gap-1.5 text-[13px] font-[550] text-ink-2 desk:col-span-12">
        <LockSimpleIcon aria-hidden className="mt-px size-4 shrink-0" />
        {/* the streak counts every session, so say so: sharing a session isn't the only thing friends learn */}
        <span>
          Only friends see the sessions you share. Friends see your current streak,
          which counts every session, shared or not.
        </span>
      </p>

      {loadError && (
        <div className="mb-4 flex flex-col items-start gap-2 desk:col-span-12">
          <p role="alert" className={`w-full ${ALERT}`}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={BTN_QUIET}>
            Try again
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className={`mb-4 ${ALERT} desk:col-span-12`}>
          {error}
        </p>
      )}

      {/* always in the page, so screen readers hear it when it changes */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {/* desk: the friend rail sits left of the feed; `contents` keeps the phone stack unchanged */}
      {/* it scrolls on its own when taller than the screen (WCAG 2.4.11); p-1 inside -m-1 leaves room for focus rings */}
      <div className="contents desk:-m-1 desk:block desk:col-span-4 desk:sticky desk:top-10 desk:self-start desk:max-h-[calc(100dvh-5rem)] desk:overflow-y-auto desk:overscroll-contain desk:p-1 desk:[scrollbar-width:thin] desk:[scrollbar-gutter:stable]">
        {/* desk only: the same toggle as the header button, which is hidden there; opening still moves focus to the search box */}
        <div className="mb-4 hidden desk:block">
          <button
            type="button"
            aria-expanded={searchOpen}
            aria-controls="friend-search"
            onClick={() => setSearchOpen(!searchOpen)}
            className={`${BTN_QUIET} w-full aria-expanded:border-ember-ink aria-expanded:bg-ember-wash aria-expanded:text-ember-ink`}
          >
            <UserPlusIcon aria-hidden className="size-5" />
            Add a friend
          </button>
        </div>
        {searchOpen && (
          <FriendSearch
            lists={lists}
            onAdd={addFriend}
            onAccept={(id) => respond(id, "accept")}
            onCancel={removeFriendship}
          />
        )}

        {loading && <FriendsSkeleton />}

        {!loading && !loadError && (
          <div className={FADE_IN}>
            <RequestList
              incoming={lists.incoming}
              outgoing={lists.outgoing}
              onAccept={(id) => thenFocusFriends(() => respond(id, "accept"))}
              onDecline={(id) => thenFocusFriends(() => respond(id, "decline"))}
              onCancel={(id) => thenFocusFriends(() => removeFriendship(id))}
            />

            <FriendList
              friends={lists.friends}
              onRemove={(id) => thenFocusFriends(() => removeFriendship(id))}
              summaryRef={friendsRef}
            />
          </div>
        )}
      </div>

      {/* refreshKey reloads the feed in place, so a new or removed friend's sessions show up right */}
      <div className="contents desk:block desk:col-span-8 desk:max-w-[42rem]">
        <FeedList
          refreshKey={feedRefresh}
          listsFailed={loadError !== ""}
          hasFriends={lists.friends.length > 0}
          onFindFriends={() => setSearchOpen(true)}
        />
      </div>
    </main>
  );
}
