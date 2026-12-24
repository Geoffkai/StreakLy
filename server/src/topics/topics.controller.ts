import type { Request, Response } from "express";
import type {
  TopicNoteResponse,
  TopicResponse,
  TopicsResponse,
} from "../contract/api";
import {
  findTopicsBySubject,
  createTopic,
  updateTopic,
  updateTopicArchived,
  updateTopicStudyUrl,
  updateTopicNextNote,
} from "./topics.model";
import { parseName, parseHours, parseStudyUrl, parseShortText } from "../lib/validation";
import { isDuplicate, isInvalidId } from "../lib/dbErrors";

export async function listTopics(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const subjectId = req.query.subjectId;

    // query values can be a string, an array (?a=1&a=2) or missing
    if (typeof subjectId !== "string") {
      return res.status(422).json({ message: "subjectId is required" });
    }

    const topics = await findTopicsBySubject(subjectId, userId);
    const body: TopicsResponse = { topics };
    return res.status(200).json(body);
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }
    console.error(err);
    return res.status(500).json({ ok: false });
  }
}

export async function addTopic(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;
    const subjectId = req.body?.subject_id;
    const name = parseName(req.body?.name);
    const hours = parseHours(req.body?.estimated_hours);
    const rawUrl = req.body?.study_url ?? null; // optional
    const studyUrl = parseStudyUrl(rawUrl);

    if (typeof subjectId !== "string") {
      return res.status(422).json({ message: "Wrong or invalid topic format" });
    }

    if (!name || !hours) {
      return res.status(422).json({ message: "Bad Request" });
    }

    if (rawUrl !== null && studyUrl === null) {
      return res.status(422).json({ message: "Enter a full web link, like https://example.com/notes." });
    }

    const topic = await createTopic(subjectId, name, hours, studyUrl, userId);

    if (!topic) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: TopicResponse = { topic };
    return res.status(201).json(body);
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Topic already exists" });
    }

    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function editTopic(req: Request<{ id: string }>, res: Response) {
  try {
    const topicId = req.params.id;
    const parsedName = parseName(req.body?.name);
    const hours = parseHours(req.body?.estimated_hours);
    const userId = res.locals.userId;

    if (!parsedName || !hours) {
      return res.status(422).json({ message: "Bad Request" });
    }

    const topic = await updateTopic(topicId, parsedName, hours, userId);

    if (!topic) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: TopicResponse = { topic };
    return res.status(200).json(body);
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Topic already exists" });
    }

    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function setTopicArchived(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const topicId = req.params.id;
    const isArchived =
      typeof req.body?.is_archived === "boolean" ? req.body?.is_archived : null;
    const userId = res.locals.userId;

    if (isArchived === null) {
      return res.status(422).json({ message: "Wrong or invalid format" });
    }

    const topic = await updateTopicArchived(topicId, isArchived, userId);

    if (!topic) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: TopicResponse = { topic };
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

/**
 * PATCH /topics/:id/study-url — sets or clears one topic's web link.
 *
 * @returns 200 `{ topic }`, 422 unless `study_url` is an http(s) link or null,
 *          404 if the id is malformed or not theirs, or 500.
 */
export async function setTopicStudyUrl(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const raw = req.body?.study_url;
    const studyUrl = parseStudyUrl(raw);

    // null clears the link; anything else that didn't parse (or is missing) is bad input
    if (raw !== null && studyUrl === null) {
      return res.status(422).json({ message: "Enter a full web link, like https://example.com/notes." });
    }

    const topic = await updateTopicStudyUrl(
      req.params.id,
      studyUrl,
      res.locals.userId,
    );

    if (!topic) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: TopicResponse = { topic };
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

/**
 * PATCH /topics/:id/next-note — sets or clears one topic's note for next time.
 *
 * @returns 200 `{ note }`, 422 unless `next_note` is up to 200 characters of plain text or null,
 *          404 if the id is malformed or not theirs, or 500.
 */
export async function setTopicNextNote(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const nextNote = parseShortText(req.body?.next_note, 200);

    if (nextNote === undefined) {
      return res.status(422).json({ message: "Keep the note to one line of up to 200 characters." });
    }

    const note = await updateTopicNextNote(
      req.params.id,
      nextNote,
      res.locals.userId,
    );

    if (!note) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: TopicNoteResponse = { note };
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
