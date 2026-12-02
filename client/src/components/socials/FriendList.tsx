import { useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { CaretRightIcon, UsersIcon } from "@phosphor-icons/react";
import { BTN_PRIMARY, BTN_QUIET } from "../ui/classes";
import EmptyState from "../ui/EmptyState";
import Avatar from "./Avatar";
import type { Friend } from "./types";

type Props = {
  friends: Friend[];
  onRemove: (friendshipId: string) => void;
  summaryRef: RefObject<HTMLElement | null>; // Socials moves focus here after a row leaves a list
};

export default function FriendList({ friends, onRemove, summaryRef }: Props) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null); // friendship waiting for "Remove?" confirm

  function keep(friendshipId: string) {
    // render the Remove button again first, so there is something to focus
    flushSync(() => setConfirmingId(null));
    document.getElementById(`remove-${friendshipId}`)?.focus();
  }

  return (
    <details className="group mb-7">
      <summary
        ref={summaryRef}
        className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[20px] border border-line bg-sheet px-4 font-[650] transition hover:bg-paper"
      >
        <UsersIcon aria-hidden className="size-5" />
        Friends · {friends.length}
        <CaretRightIcon
          aria-hidden
          className="ml-auto size-5 text-ink-3 transition group-open:rotate-90"
        />
      </summary>

      {friends.length === 0 ? (
        <div className="mt-2">
          <EmptyState title="No friends yet">
            Use the add button above to find classmates.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded-[20px] border border-line bg-sheet">
          {friends.map((friend) => (
            <li
              key={friend.friendship_id}
              // basis-24: without it the name shrinks to nothing next to Confirm · Keep instead of the buttons wrapping
              className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
            >
              <Avatar name={friend.name} userId={friend.user_id} />
              <div className="min-w-0 flex-1 basis-24">
                <b className="block text-[15px] break-words">{friend.name}</b>
                {/* the streak needs ?today= on GET /friends; without it, fall back to the old meta line */}
                {typeof friend.streak === "number" ? (
                  <span className="flex items-center gap-1.5 text-[13px] font-[550] text-ink-3">
                    {friend.streak > 0 && (
                      <i aria-hidden className="size-2 shrink-0 rounded-[25%] bg-ember" />
                    )}
                    {friend.streak > 0
                      ? `${friend.streak}-day streak`
                      : "No streak right now"}
                  </span>
                ) : (
                  <span className="text-[13px] font-[550] text-ink-3">
                    Friends since{" "}
                    {new Date(friend.since).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>
              {confirmingId === friend.friendship_id ? (
                <div className="ml-auto flex gap-2">
                  {/* ! beats BTN_PRIMARY's 52px: row buttons are 44px in the design */}
                  <button
                    type="button"
                    autoFocus
                    aria-label={`Confirm removing ${friend.name}`}
                    onClick={() => onRemove(friend.friendship_id)}
                    className={`${BTN_PRIMARY} min-h-11! text-sm`}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    aria-label={`Keep ${friend.name}`}
                    onClick={() => keep(friend.friendship_id)}
                    className={`${BTN_QUIET} text-sm`}
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  id={`remove-${friend.friendship_id}`}
                  aria-label={`Remove ${friend.name}`}
                  onClick={() => setConfirmingId(friend.friendship_id)}
                  className={`ml-auto ${BTN_QUIET} text-sm`}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
