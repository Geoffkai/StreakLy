import type { Request, Response } from "express";
import type {
  ImportSubjectsResponse,
  SubjectResponse,
  SubjectsResponse,
} from "../contract/api";
import {
  findSubjectsByUser,
  createSubject,
  updateSubjectName,
  updateSubjectArchived,
  updateSubjectExamDate,
  importSubjects,
} from "./subjects.model";
import {
  parseName,
  parseLocalDate,
  parseImportSubjects,
} from "../lib/validation";
import { isDuplicate, isInvalidId } from "../lib/dbErrors";

/**
 * GET /subjects — all of the logged-in user's subjects, newest first.
 *
 * @returns 200 `{ subjects }`, or 500 on a database error.
 */
export async function listSubjects(_req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    const subjects = await findSubjectsByUser(userId);
    const body: SubjectsResponse = { subjects };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false });
  }
}

/**
 * POST /subjects — creates a subject for the logged-in user.
 *
 * @returns 201 `{ subject }`, 422 if the name is missing or blank, 409 if the
 *          user already has that name, or 500 on a database error.
 */
export async function addSubject(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    const parsedName = parseName(req.body?.name);
    if (!parsedName) {
      return res.status(422).json({ message: "Wrong or invalid name format" });
    }

    const subject = await createSubject(parsedName, userId);
    if (subject === "taken") {
      return res.status(409).json({ message: "Subject already exists" });
    }

    const body: SubjectResponse = { subject };
    return res.status(201).json(body);
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Subject already exists" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}

/**
 * PATCH /subjects/:id — renames one of the user's subjects.
 *
 * @returns 200 `{ subject }`, 422 if the name is missing or blank, 404 if the id
 *          is malformed or not theirs, 409 if the name is taken, or 500.
 */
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
    if (subject === "taken") {
      return res.status(409).json({ message: "Subject already exists" });
    }

    if (!subject) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: SubjectResponse = { subject };
    return res.status(200).json(body);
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

/**
 * PATCH /subjects/:id/archived — archives or restores one of the user's subjects.
 *
 * @returns 200 `{ subject }`, 422 unless `is_archived` is a boolean, 404 if the
 *          id is malformed or not theirs, or 500.
 */
export async function setSubjectArchived(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const subjectId = req.params.id;
    // null marks invalid input, so `false` (restore) still passes the check below.
    const isArchived =
      typeof req.body?.is_archived === "boolean" ? req.body?.is_archived : null;

    if (isArchived === null) {
      return res.status(422).json({ message: "Wrong or invalid format" });
    }

    const subject = await updateSubjectArchived(isArchived, subjectId, userId);

    if (!subject) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: SubjectResponse = { subject };
    return res.status(200).json(body);
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}

/**
 * POST /subjects/import — adds the courses read off a Form 5.
 *
 * @returns 200 `{ created, updated }`, 422 unless `subjects` is 1-30 valid
 *          items, 409 if a course's `seen` is out of date (nothing is saved), or 500.
 */
export async function importSubjectList(req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    const subjects = parseImportSubjects(req.body?.subjects);
    if (!subjects) {
      return res.status(422).json({ message: "Wrong or invalid subjects format" });
    }

    const result = await importSubjects(subjects, userId);
    if (result === "changed") {
      return res.status(409).json({
        message: "Your subjects changed since you opened this list, so nothing was added. Check the list, then import again.",
      });
    }

    const body: ImportSubjectsResponse = result;
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
}

/**
 * PATCH /subjects/:id/exam-date — sets or clears one subject's exam date.
 *
 * @returns 200 `{ subject }`, 422 unless `exam_date` is a real YYYY-MM-DD day or
 *          null, 404 if the id is malformed or not theirs, or 500.
 */
export async function setSubjectExamDate(
  req: Request<{ id: string }>,
  res: Response,
) {
  try {
    const userId = res.locals.userId;
    const subjectId = req.params.id;
    const raw = req.body?.exam_date;
    const examDate = parseLocalDate(raw);

    // null clears the date; anything else that didn't parse (or is missing) is bad input
    if (raw !== null && examDate === null) {
      return res.status(422).json({ message: "Wrong or invalid date format" });
    }

    const subject = await updateSubjectExamDate(examDate, subjectId, userId);

    if (!subject) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: SubjectResponse = { subject };
    return res.status(200).json(body);
  } catch (err) {
    if (isInvalidId(err)) {
      return res.status(404).json({ message: "No match found" });
    }
    console.error(err);
    res.status(500).json({ ok: false });
  }
}
