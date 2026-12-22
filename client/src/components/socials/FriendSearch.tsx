import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import type { Json, SearchResponse } from "../../../../server/src/contract/api";
import { ALERT, BTN_PRIMARY, BTN_QUIET, FADE_IN, HEADING, INPUT, SHEET } from "../ui/classes";
import Avatar from "./Avatar";
import type { FriendLists, FriendStatus, SearchUser } from "./types";

type Props = {
  lists: FriendLists;
  onAdd: (userId: string) => Promise<unknown>;
  onAccept: (friendshipId: string) => void;
  onCancel: (friendshipId: string) => void;
};

export default function FriendSearch({ lists, onAdd, onAccept, onCancel }: Props) {
  const [query, setQuery] = useState("");
  // remember which query the results belong to, so "no match" only shows for the current one
  const [results, setResults] = useState<{ q: string; users: SearchUser[] }>({
    q: "",
    users: [],
  });
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again" to run the search again
  const [sending, setSending] = useState<Set<string>>(new Set()); // users whose request is still being sent
  const inputRef = useRef<HTMLInputElement>(null);

  const q = query.trim();

  // wait 300ms after the last keystroke, so typing a name sends one request, not one per letter
  useEffect(() => {
    if (q.length < 2) return;
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<Json<SearchResponse>>(
          `/friends/search?q=${encodeURIComponent(q)}`,
        );
        // a slower, older search must not overwrite a newer one
        if (!ignore) {
          setResults({ q, users: data.users });
          setError("");
        }
      } catch (error) {
        if (!ignore) {
          setError(error instanceof Error ? error.message : "Search failed");
        }
      }
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, attempt]);

  function retry() {
    setError("");
    setAttempt(attempt + 1);
    inputRef.current?.focus(); // the Try again button is about to disappear
  }

  // Cancel needs the friendship id the server makes, so Add waits for it instead of guessing
  async function add(userId: string) {
    if (sending.has(userId)) return;
    setSending((current) => new Set(current).add(userId));
    try {
      await onAdd(userId);
    } finally {
      // never leave the button on "Sending…"
      setSending((current) => {
        const next = new Set(current);
        next.delete(userId);
        return next;
      });
    }
  }

  // read the status from the friend lists, so it stays right after Add / Accept / Remove
  function statusOf(userId: string): FriendStatus {
    if (lists.friends.some((f) => f.user_id === userId)) return "friends";
    if (lists.outgoing.some((r) => r.user_id === userId)) return "outgoing";
    if (lists.incoming.some((r) => r.user_id === userId)) return "incoming";
    return null;
  }

  // each row has ONE button whose text changes, so focus stays on it after Add / Accept / Cancel
  function rowAction(user: SearchUser) {
    const status = statusOf(user.id);
    if (status === "friends") {
      return { text: "Friends", label: `Friends with ${user.name}`, primary: false, onClick: undefined };
    }
    if (status === "outgoing") {
      const request = lists.outgoing.find((r) => r.user_id === user.id);
      return {
        text: "Pending · Cancel",
        label: `Pending · Cancel request to ${user.name}`,
        primary: false,
        onClick: () => request && onCancel(request.friendship_id),
      };
    }
    if (status === "incoming") {
      const request = lists.incoming.find((r) => r.user_id === user.id);
      return {
        text: "Accept",
        label: `Accept ${user.name}`,
        primary: true,
        onClick: () => request && onAccept(request.friendship_id),
      };
    }
    if (sending.has(user.id)) {
      return { text: "Sending…", label: `Sending a request to ${user.name}`, primary: true, onClick: undefined };
    }
    return { text: "Add", label: `Add ${user.name}`, primary: true, onClick: () => add(user.id) };
  }

  // results for an older query don't sit under a new one
  const showResults = q.length >= 2 && results.q === q;
  const n = results.users.length;
  let statusText = q.length > 0 && q.length < 2 ? "Type at least 2 letters." : "";
  if (showResults) {
    statusText =
      n === 0
        ? "No one by that name yet."
        : `${n} ${n === 1 ? "person" : "people"} found`;
  }

  return (
    <section
      id="friend-search"
      aria-labelledby="search-h"
      className={`mb-7 p-4 ${SHEET} ${FADE_IN}`}
    >
      {/* desk: the rail's "Add a friend" toggle sits right above, so the heading is for screen readers only */}
      <h2
        id="search-h"
        className={`mb-3 text-[18px] leading-tight ${HEADING} desk:sr-only`}
      >
        Add a friend
      </h2>
      <label htmlFor="friend-q" className="mb-1.5 block text-sm font-bold">
        Search by name
      </label>
      <input
        type="search"
        id="friend-q"
        ref={inputRef}
        value={query}
        placeholder="e.g. Bea Santos"
        maxLength={50}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
        // desk: hides the off-palette native ×; Escape still clears a search box there
        className={`${INPUT} desk:[&::-webkit-search-cancel-button]:appearance-none`}
      />

      {error && (
        <div className="mt-3 flex flex-col items-start gap-2">
          <p role="alert" className={`w-full ${ALERT}`}>
            {error}
          </p>
          <button type="button" onClick={retry} className={BTN_QUIET}>
            Try again
          </button>
        </div>
      )}

      {/* always in the page, so screen readers hear the count when it changes */}
      <p role="status" className="mt-3 text-[13px] font-[550] text-ink-2">
        {statusText}
      </p>

      {showResults && n > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {results.users.map((user) => {
            const action = rowAction(user);
            return (
              // wraps: on a narrow phone a long button drops below instead of squeezing the name
              <li key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Avatar name={user.name} userId={user.id} />
                <b className="min-w-0 flex-1 basis-24 text-[15px] break-words">
                  {user.name}
                </b>
                {/* ! beats BTN_PRIMARY's 52px: row buttons are 44px in the design */}
                <button
                  type="button"
                  aria-label={action.label}
                  aria-disabled={action.onClick ? undefined : true}
                  onClick={action.onClick}
                  // aria-disabled ("Sending…", "Friends"): no hover change or press, so it doesn't look pressable
                  className={
                    action.primary
                      ? `ml-auto ${BTN_PRIMARY} min-h-11! text-[15px] aria-disabled:cursor-default aria-disabled:hover:bg-ember-deep aria-disabled:active:scale-100 desk:whitespace-nowrap`
                      : `ml-auto ${BTN_QUIET} text-[15px] aria-disabled:cursor-default aria-disabled:text-ink-2 aria-disabled:hover:border-line-2 aria-disabled:active:scale-100 desk:whitespace-nowrap`
                  }
                >
                  {action.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
