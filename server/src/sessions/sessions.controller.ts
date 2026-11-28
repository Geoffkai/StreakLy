import type { Request, Response } from "express";
import {
  createSession,
  findSessions,
  updateSessionShared,
  deleteSession,
} from "./sessions.model";
import { parseTimeStamp, parseLocalDate } from "../lib/validation";
import { isInvalidId } from "../lib/dbErrors";

export async function addSession(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const topicId = req.body?.topic_id;
    const startedAt = parseTimeStamp(req.body?.started_at);
    const endedAt = parseTimeStamp(req.body?.ended_at);
    const localDate = parseLocalDate(req.body?.local_date);
    const isShared = req.body?.is_shared === true; //optional; only an explicit true shares it

    if (typeof topicId !== "string" || !startedAt || !endedAt || !localDate) {
      return res
        .status(422)
        .json({ message: "Wrong or invalid session format" });
    }

    // computed here, never taken from the client
    const durationSeconds = Math.round(
      (endedAt.getTime() - startedAt.getTime()) / 1000,
    );

    if (durationSeconds < 1 || endedAt.getTime() > new Date().getTime()) {
      return res.status(422).json({
        message: "Session must end after it starts and not in the future",
      });
    }

    const session = await createSession(
      { topicId, startedAt, endedAt, durationSeconds, localDate, isShared },
      userId,
    );

    if (!session) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(201).json({ session });
  } catch (error) {
    if (isInvalidId(error)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function listSessions(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const { subjectId, from, to } = req.query;

    // every filter is optional: missing -> null, but if it's sent it must be valid
    if (subjectId !== undefined && typeof subjectId !== "string") {
      return res.status(422).json({ message: "Invalid subjectId" });
    }

    const fromDate = from === undefined ? null : parseLocalDate(from);
    const toDate = to === undefined ? null : parseLocalDate(to);

    if ((from !== undefined && !fromDate) || (to !== undefined && !toDate)) {
      return res.status(422).json({ message: "Dates must be YYYY-MM-DD" });
    }

    const sessions = await findSessions(userId, {
      subjectId: subjectId ?? null,
      from: fromDate,
      to: toDate,
    });

    return res.status(200).json({ sessions });
  } catch (error) {
    if (isInvalidId(error)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function setSessionShared(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const sessionId = req.params.id;
    const isShared =
      typeof req.body?.is_shared === "boolean" ? req.body?.is_shared : null;
    const userId = res.locals.userId;

    if (isShared === null) {
      return res.status(422).json({ message: "Wrong or invalid format" });
    }

    const session = await updateSessionShared(isShared, sessionId, userId);

    if (!session) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(200).json({ session });
  } catch (error) {
    if (isInvalidId(error)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function removeSession(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const deleted = await deleteSession(req.params.id, res.locals.userId);

    if (!deleted) {
      return res.status(404).json({ message: "No match found" });
    }
    //204 = done, nothing to send back, so no .json()
    return res.status(204).end();
  } catch (error) {
    if (isInvalidId(error)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}
