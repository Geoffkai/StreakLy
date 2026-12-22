import type { Request, Response } from "express";
import type {
  FriendRequestResponse,
  FriendResponse,
  FriendsResponse,
  SearchResponse,
} from "../contract/api";
import { DatabaseError } from "pg";
import {
  searchProfiles,
  findFriendships,
  createRequest,
  acceptRequest,
  declineRequest,
  deleteFriendship,
} from "./friends.model";
import { isDuplicate, isInvalidId } from "../lib/dbErrors";
import { parseLocalDate, isCurrentDay } from "../lib/validation";
import { findCurrentStreaks } from "../progress/progress.model";

// foreign key failed: the user_id has no profile
function isUnknownProfile(value: unknown): boolean {
  return value instanceof DatabaseError && value.code === "23503";
}

export async function searchUsers(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (q.length < 2 || q.length > 50) {
      return res
        .status(422)
        .json({ message: "Search must be 2 to 50 characters" });
    }

    // without this, "%" or "_" would act as wildcards and match everyone
    const escaped = q.replace(/[\\%_]/g, "\\$&");
    const users = await searchProfiles(`%${escaped}%`, userId);

    const body: SearchResponse = { users };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function listFriends(req: Request, res: Response) {
  try {
    const today = parseLocalDate(req.query.today);
    if (req.query.today !== undefined && !today) {
      return res.status(422).json({ message: "today must be YYYY-MM-DD" });
    }
    // a past today would let a friend replay your streak day by day and rebuild your study history
    if (today && !isCurrentDay(today)) {
      return res
        .status(422)
        .json({ message: "today must be your current date" });
    }

    const lists = await findFriendships(res.locals.userId);
    // accepted friends only: pending requests and strangers get no streak
    const streaks = today
      ? await findCurrentStreaks(lists.friends.map((f) => f.user_id), today)
      : null;

    const body: FriendsResponse = {
      ...lists,
      friends: lists.friends.map((f) => ({
        ...f,
        streak: streaks ? (streaks.get(f.user_id) ?? 0) : null,
      })),
    };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function sendRequest(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const addresseeId = req.body?.user_id;

    // postgres reads uuids case-insensitively, so compare in lowercase
    if (
      typeof addresseeId !== "string" ||
      addresseeId.toLowerCase() === userId
    ) {
      return res.status(422).json({ message: "Invalid user_id" });
    }

    const request = await createRequest(addresseeId, userId);

    // no row came back: the pair is pending, accepted, or declined within 30 days
    if (!request) {
      return res.status(409).json({ message: "You can't send this person a friend request right now" });
    }

    const body: FriendRequestResponse = { request };
    return res.status(201).json(body);
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Friendship already exists" });
    }

    if (isInvalidId(err) || isUnknownProfile(err)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function respondToRequest(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const friendshipId = req.params.id;
    const action = req.body?.action;

    if (action !== "accept" && action !== "decline") {
      return res
        .status(422)
        .json({ message: 'action must be "accept" or "decline"' });
    }

    if (action === "decline") {
      const declined = await declineRequest(friendshipId, userId);

      if (!declined) {
        return res.status(404).json({ message: "No match found" });
      }

      return res.status(204).end();
    }

    const friend = await acceptRequest(friendshipId, userId);

    if (!friend) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: FriendResponse = { friend };
    return res.status(200).json(body);
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function removeFriendship(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const deleted = await deleteFriendship(req.params.id, res.locals.userId);

    if (!deleted) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(204).end();
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}
