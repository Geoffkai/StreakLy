import type { Request, Response } from "express";
import type {
  TopicResponse,
  TopicsResponse,
} from "../contract/api";
import {
  findTopicsBySubject,
  createTopic,
  updateTopic,
  updateTopicArchived,
} from "./topics.model";
import { parseName, parseHours } from "../lib/validation";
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

    if (typeof subjectId !== "string") {
      return res.status(422).json({ message: "Wrong or invalid topic format" });
    }

    if (!name || !hours) {
      return res.status(422).json({ message: "Bad Request" });
    }

    const topic = await createTopic(subjectId, name, hours, userId);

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
