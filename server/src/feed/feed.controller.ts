import type { Request, Response } from "express";
import {
  findFeed,
  upsertReaction,
  deleteReaction,
} from "./feed.model";
import { isInvalidId } from "../lib/dbErrors";
import { withProofUrls } from "../lib/storage";

export async function listFeed(_req: Request, res: Response) {
  try {
    // photos are signed only for rows the feed query already allowed (D31)
    const posts = await withProofUrls(await findFeed(res.locals.userId));
    return res.status(200).json({ posts });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function setReaction(
  req: Request<{ sessionId: string }>,
  res: Response,
) {
  try {
    const type: unknown = req.body?.type;

    if (type !== "fire" && type !== "clap" && type !== "heart") {
      return res
        .status(422)
        .json({ message: 'type must be "fire", "clap" or "heart"' });
    }

    const reaction = await upsertReaction(
      req.params.sessionId,
      type,
      res.locals.userId,
    );

    if (!reaction) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(200).json({ reaction });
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

export async function removeReaction(
  req: Request<{ sessionId: string }>,
  res: Response,
) {
  try {
    const deleted = await deleteReaction(
      req.params.sessionId,
      res.locals.userId,
    );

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
