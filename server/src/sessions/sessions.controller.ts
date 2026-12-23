import type { Request, Response } from "express";
import type {
  ProofUploadResponse,
  SessionResponse,
  SessionsResponse,
} from "../contract/api";
import {
  createSession,
  findSessions,
  updateSessionShared,
  shortenSession,
  deleteSession,
  findSessionProof,
  updateSessionProof,
} from "./sessions.model";
import { randomUUID } from "node:crypto";
import { parseTimeStamp, parseLocalDate } from "../lib/validation";
import { isInvalidId } from "../lib/dbErrors";
import {
  createProofUpload,
  proofExists,
  removeProofs,
  removeProofFolder,
  listProofs,
  withProofUrls,
} from "../lib/storage";

// a Map, so a content_type like "toString" can't match an inherited key
const PROOF_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const PROOF_FILE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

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

    // local_date is the start's day in the user's time zone, so at most one day from its UTC date.
    // The one-day cap also stops a 1900 start from overflowing the integer column
    const dayGap = Math.abs(
      Date.parse(localDate) - Date.parse(startedAt.toISOString().slice(0, 10)),
    );

    if (
      durationSeconds < 1 ||
      durationSeconds > 86_400 ||
      dayGap > 86_400_000 ||
      endedAt.getTime() > new Date().getTime()
    ) {
      return res.status(422).json({
        message:
          "Session must end after it starts, last at most a day, match its date and not be in the future",
      });
    }

    const session = await createSession(
      { topicId, startedAt, endedAt, durationSeconds, localDate, isShared },
      userId,
    );

    if (!session) {
      return res.status(404).json({ message: "No match found" });
    }

    const [withUrl] = await withProofUrls([session]);
    const body: SessionResponse = { session: withUrl };
    return res.status(201).json(body);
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

    const body: SessionsResponse = { sessions: await withProofUrls(sessions) };
    return res.status(200).json(body);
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

    const [withUrl] = await withProofUrls([session]);
    const body: SessionResponse = { session: withUrl };
    return res.status(200).json(body);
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

/**
 * PATCH /sessions/:id/duration — shortens a session, keeping its start.
 *
 * @returns 200 `{ session }`, 422 unless `duration_seconds` is a whole number from 60
 *          to the session's current length, 404 if the id is malformed or not theirs, or 500.
 */
export async function setSessionDuration(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const sessionId = req.params.id;
    const userId = res.locals.userId;
    const seconds: unknown = req.body?.duration_seconds;

    // a day is the longest a session can be, and stays inside the integer column
    if (
      typeof seconds !== "number" ||
      !Number.isInteger(seconds) ||
      seconds < 60 ||
      seconds > 86_400
    ) {
      return res.status(422).json({
        message: "duration_seconds must be a whole number from 60 to 86400",
      });
    }

    const session = await shortenSession(seconds, sessionId, userId);

    if (!session) {
      if (await findSessionProof(sessionId, userId)) {
        return res
          .status(422)
          .json({ message: "A session can only be made shorter" });
      }
      return res.status(404).json({ message: "No match found" });
    }

    const [withUrl] = await withProofUrls([session]);
    const body: SessionResponse = { session: withUrl };
    return res.status(200).json(body);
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

    await removeProofFolder(`${res.locals.userId}/${deleted.id}`);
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

export async function startProofUpload(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const sessionId = req.params.id;
    const extension = PROOF_EXTENSIONS.get(req.body?.content_type);

    if (!extension) {
      return res.status(422).json({
        message: "content_type must be image/jpeg, image/png or image/webp",
      });
    }

    const session = await findSessionProof(sessionId, userId);

    if (!session) {
      return res.status(404).json({ message: "No match found" });
    }

    // a successful PUT leaves one object, so 3+ means slots asked for and never used
    const folder = `${userId}/${session.id}`;
    if ((await listProofs(folder)).length >= 3) {
      return res.status(429).json({
        message: "Too many photo uploads for this session. Try again later.",
      });
    }

    // a new name per upload, so a replaced photo never collides with the old one
    const upload = await createProofUpload(
      `${folder}/${randomUUID()}.${extension}`,
    );

    const body: ProofUploadResponse = { upload };
    return res.status(201).json(body);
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

export async function setSessionProof(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const sessionId = req.params.id;
    const path: unknown = req.body?.path;

    if (typeof path !== "string") {
      return res.status(422).json({ message: "Invalid photo path" });
    }

    const current = await findSessionProof(sessionId, userId);

    if (!current) {
      return res.status(404).json({ message: "No match found" });
    }

    // only a file in the caller's folder for this session: blocks other users' photos and "../"
    const folder = `${userId}/${current.id}`;
    if (
      !path.startsWith(`${folder}/`) ||
      !PROOF_FILE.test(path.slice(folder.length + 1))
    ) {
      return res.status(422).json({ message: "Invalid photo path" });
    }

    if (!(await proofExists(path))) {
      return res.status(422).json({ message: "Upload the photo first" });
    }

    const session = await updateSessionProof(path, current.id, userId);

    if (!session) {
      await removeProofs([path]);
      return res.status(404).json({ message: "No match found" });
    }

    // re-read so a racing PUT's winner is the one kept
    const latest = await findSessionProof(current.id, userId);
    await removeProofFolder(folder, latest?.proof_image_path ?? null);

    const [withUrl] = await withProofUrls([session]);
    const body: SessionResponse = { session: withUrl };
    return res.status(200).json(body);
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

export async function removeSessionProof(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const current = await findSessionProof(req.params.id, userId);

    if (!current) {
      return res.status(404).json({ message: "No match found" });
    }

    await updateSessionProof(null, current.id, userId);
    await removeProofFolder(`${userId}/${current.id}`);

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
