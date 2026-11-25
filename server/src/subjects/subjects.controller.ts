import type { Request, Response } from "express";
import {
  findSubjectsByUser,
  createSubject,
  updateSubjectName,
  updateSubjectArchived,
} from "./subjects.model";
import { parseName } from "../lib/validation";
import { isDuplicate, isInvalidId } from "../lib/dbErrors";

export async function listSubjects(_req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    const subjects = await findSubjectsByUser(userId);
    return res.status(200).json({ subjects });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false });
  }
}

export async function addSubject(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    const parsedName = parseName(req.body?.name);
    if (!parsedName) {
      return res.status(422).json({ message: "Wrong or invalid name format" });
    }

    const subject = await createSubject(parsedName, userId);

    return res.status(201).json({ subject });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Subject already exists" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}

export async function renameSubject(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const parsedName = parseName(req.body?.name);
    const userId = res.locals.userId;
    const subjectId = req.params.id;

    if (!parsedName) {
      return res.status(422).json({ message: "Wrong or invalid name format" });
    }

    const subject = await updateSubjectName(parsedName, subjectId, userId);

    if (!subject) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(200).json({ subject });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Subject already exists" });
    }
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}

export async function setSubjectArchived(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const subjectId = req.params.id;
    const isArchived =
      typeof req.body?.is_archived === "boolean" ? req.body?.is_archived : null;

    if (isArchived === null) {
      return res.status(422).json({ message: "Wrong or invalid format" });
    }

    const subject = await updateSubjectArchived(isArchived, subjectId, userId);

    if (!subject) {
      return res.status(404).json({ message: "No match found" });
    }

    return res.status(200).json({ subject });
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}
