import { useEffect, useRef, useState } from "react";
import { LockSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import { apiFetch } from "../lib/api";
import { localToday } from "../lib/dates";
import { ALERT, BTN_QUIET, BTN_TINT, PAGE_TITLE } from "../components/ui/classes";
import FriendSearch from "../components/socials/FriendSearch";
import RequestList from "../components/socials/RequestList";
import FriendList from "../components/socials/FriendList";
import FeedList from "../components/socials/FeedList";
import type { FriendLists } from "../components/socials/types";

export default function Socials() {
  const [lists, setLists] = useState<FriendLists>({
    friends: [],
    incoming: [],
    outgoing: [],
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(true); // hides "Friends · 0" until the first load ends
  const [loadError, setLoadError] = useState(""); // /friends failed: no lists then
  const [error, setError] = useState(""); // a friend action failed: the lists stay
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to run the load again
  const [feedKey, setFeedKey] = useState(0); // bumped after a friend change to reload the feed
  const titleRef = useRef<HTMLHeadingElement>(null);
  const friendsRef = useRef<HTMLElement>(null); // the "Friends · N" row

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch(`/friends?today=${localToday()}`); // today makes the server include each friend's streak
        setLists(data);
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Could not load friends",
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [attempt]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(attempt + 1);
    titleRef.current?.focus(); // the Try again button is about to disappear
  }

  // every friend action moves a row between the three lists, so reload them all after it
  async function friendAction(
    path: string,
    options: RequestInit,
    fallback: string,
  ) {
    setError("");
    try {
      await apiFetch(path, options);
      const data = await apiFetch(`/friends?today=${localToday()}`); // today makes the server include each friend's streak
      setLists(data);
      setFeedKey((key) => key + 1);
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : fallback);
      return false;
    }
  }

  function addFriend(userId: string) {
    return friendAction(
      "/friends/requests",
      { method: "POST", body: JSON.stringify({ user_id: userId }) },
      "Could not send the request",
    );
  }

  function respond(friendshipId: string, action: "accept" | "decline") {
    return friendAction(
      `/friends/requests/${friendshipId}`,
      { method: "PATCH", body: JSON.stringify({ action }) },
      "Could not answer the request",
    );
  }

  // cancels an outgoing request or removes a friend: same endpoint
  function removeFriendship(friendshipId: string) {
    return friendAction(
      `/friends/${friendshipId}`,
      { method: "DELETE" },
      "Could not update your friends",
    );
  }

  // the row the user acted on is gone, so focus moves to the friends row instead of <body>
  async function focusFriendsAfter(action: Promise<boolean>) {
    if (await action) friendsRef.current?.focus();
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-28 sm:px-6">
      <title>Socials · StreakLy</title>
      <header className="flex items-center justify-between gap-3 pb-1.5">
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
          className={BTN_TINT}
        >
          <UserPlusIcon aria-hidden className="size-5" />
        </button>
      </header>
      <p className="mb-6 flex items-start gap-1.5 text-[13px] font-[550] text-ink-2">
        <LockSimpleIcon aria-hidden className="mt-px size-4 shrink-0" />
        {/* the streak counts every session, so say so: sharing a session isn't the only thing friends learn */}
        <span>
          Only friends see the sessions you share. Friends see your current streak,
          which counts every session, shared or not.
        </span>
      </p>

      {loadError && (
        <div className="mb-4 flex flex-col items-start gap-2">
          <p role="alert" className={`w-full ${ALERT}`}>
            {loadError}
          </p>
          <button type="button" onClick={retry} className={BTN_QUIET}>
            Try again
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className={`mb-4 ${ALERT}`}>
          {error}
        </p>
      )}

      {searchOpen && (
        <FriendSearch
          lists={lists}
          onAdd={addFriend}
          onAccept={(id) => respond(id, "accept")}
          onCancel={removeFriendship}
        />
      )}

      {loading && (
        <p className="mb-7 text-[13px] font-[550] text-ink-3">Loading…</p>
      )}

      {!loading && !loadError && (
        <>
          <RequestList
            incoming={lists.incoming}
            outgoing={lists.outgoing}
            onAccept={(id) => focusFriendsAfter(respond(id, "accept"))}
            onDecline={(id) => focusFriendsAfter(respond(id, "decline"))}
            onCancel={(id) => focusFriendsAfter(removeFriendship(id))}
          />

          <FriendList
            friends={lists.friends}
            onRemove={(id) => focusFriendsAfter(removeFriendship(id))}
            summaryRef={friendsRef}
          />
        </>
      )}

      {/* a new key remounts the feed, so a new or removed friend's sessions show up right */}
      <FeedList
        key={feedKey}
        hasFriends={lists.friends.length > 0}
        onFindFriends={() => setSearchOpen(true)}
      />
    </main>
  );
}
