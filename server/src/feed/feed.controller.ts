import type { Request, Response } from "express";
import type {
  FeedResponse,
  ReactionResponse,
} from "../contract/api";
import {
  findFeed,
  upsertReaction,
  deleteReaction,
} from "./feed.model";
import { isInvalidId } from "../lib/dbErrors";
import { withProofUrls } from "../lib/storage";
import { parseLocalDate, isCurrentDay } from "../lib/validation";
import { findCurrentStreaks } from "../progress/progress.model";

export async function listFeed(req: Request, res: Response) {
  try {
    // streaks are optional: without the client's today the server can't tell a live one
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

    // photos are signed only for rows the feed query already allowed (D31)
    const posts = await withProofUrls(await findFeed(res.locals.userId));
    const streaks = today
      ? await findCurrentStreaks(posts.map((p) => p.user_id), today)
      : null;

    const body: FeedResponse = {
      posts: posts.map((p) => ({
        ...p,
        user_streak: streaks ? (streaks.get(p.user_id) ?? 0) : null,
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

    const body: ReactionResponse = { reaction };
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
