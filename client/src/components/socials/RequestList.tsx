import { useState } from "react";
import { flushSync } from "react-dom";
import { BTN_PRIMARY, BTN_QUIET, HEADING, SHEET } from "../ui/classes";
import Avatar from "./Avatar";
import type { FriendRequest } from "./types";

type Props = {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  onAccept: (friendshipId: string) => void;
  onDecline: (friendshipId: string) => void;
  onCancel: (friendshipId: string) => void;
};

export default function RequestList({
  incoming,
  outgoing,
  onAccept,
  onDecline,
  onCancel,
}: Props) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null); // request waiting for "Decline?" confirm

  if (incoming.length === 0 && outgoing.length === 0) return null;

  function keep(friendshipId: string) {
    // render the Decline button again first, so there is something to focus
    flushSync(() => setConfirmingId(null));
    document.getElementById(`decline-${friendshipId}`)?.focus();
  }

  return (
    <section aria-labelledby="requests-h" className="mb-5">
      <h2
        id="requests-h"
        className={`mb-2.5 flex items-center gap-2 text-[17px] leading-[1.08] ${HEADING}`}
      >
        Requests
        {incoming.length > 0 && (
          <span className="inline-grid h-5.5 min-w-5.5 place-items-center rounded-md bg-ember-deep px-1 font-ui text-xs font-extrabold tracking-normal text-sheet">
            {incoming.length}
            <span className="sr-only"> waiting for you</span>
          </span>
        )}
      </h2>

      {incoming.map((request) => (
        <div key={request.friendship_id} className={`mb-3 p-3.5 ${SHEET}`}>
          <div className="mb-3 flex items-center gap-3">
            <Avatar name={request.name} />
            <div className="min-w-0">
              <b className="block text-[15px] break-words">{request.name}</b>
              <span className="text-[13px] font-[550] text-ink-3">
                sent you a friend request
              </span>
            </div>
          </div>
          {/* ! beats BTN_PRIMARY's 52px: request buttons are 44px in the design */}
          {confirmingId === request.friendship_id ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                aria-label={`Confirm declining ${request.name}`}
                onClick={() => onDecline(request.friendship_id)}
                className={`${BTN_PRIMARY} min-h-11! text-[15px]`}
              >
                Confirm
              </button>
              <button
                type="button"
                aria-label={`Keep request from ${request.name}`}
                onClick={() => keep(request.friendship_id)}
                className={`${BTN_QUIET} text-[15px]`}
              >
                Keep
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-label={`Accept ${request.name}`}
                onClick={() => onAccept(request.friendship_id)}
                className={`${BTN_PRIMARY} min-h-11! text-[15px]`}
              >
                Accept
              </button>
              <button
                type="button"
                id={`decline-${request.friendship_id}`}
                aria-label={`Decline ${request.name}`}
                onClick={() => setConfirmingId(request.friendship_id)}
                className={`${BTN_QUIET} text-[15px]`}
              >
                Decline
              </button>
            </div>
          )}
        </div>
      ))}

      {outgoing.length > 0 && (
        <ul className={`divide-y divide-line ${SHEET}`}>
          {outgoing.map((request) => (
            <li
              key={request.friendship_id}
              className="flex items-center gap-3 px-3.5 py-2.5"
            >
              <Avatar name={request.name} />
              <div className="min-w-0 flex-1">
                <b className="block text-[15px] break-words">{request.name}</b>
                <span className="text-[13px] font-[550] text-ink-3">
                  Request sent
                </span>
              </div>
              <button
                type="button"
                aria-label={`Cancel request to ${request.name}`}
                onClick={() => onCancel(request.friendship_id)}
                className={`${BTN_QUIET} text-sm`}
              >
                Cancel
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
