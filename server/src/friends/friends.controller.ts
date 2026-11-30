import type { Request, Response } from "express";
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

    return res.status(200).json({ users });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function listFriends(_req: Request, res: Response) {
  try {
    const lists = await findFriendships(res.locals.userId);
    return res.status(200).json(lists);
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

    if (!request) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(201).json({ request });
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

    return res.status(200).json({ friend });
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
