import type { Request, Response } from "express";
import type {
  ProfileResponse,
  RenameProfileResponse,
  StudyTimeResponse,
} from "../contract/api";
import {
  findProfile,
  updateProfileName,
  updateProfileStudyTime,
  findProofPaths,
} from "./profile.model";
import { parseName, parseShortText } from "../lib/validation";
import { listUserProofs, removeProofs, supabaseAdmin } from "../lib/storage";

// control chars, zero-width and bidi overrides let a name look like someone else's; zwj (u+200d) stays for emoji
const HIDDEN_CHARS = /[\p{Cc}\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/u;

/**
 * GET /me — the logged-in user's profile and study totals.
 *
 * @returns 200 `{ profile }`, 404 if no profile, 500 on DB error.
 */
export async function getProfile(_req: Request, res: Response) {
  try {
    const profile = await findProfile(res.locals.userId);

    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const body: ProfileResponse = { profile };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function renameProfile(req: Request, res: Response) {
  try {
    const name = parseName(req.body?.name);

    // 50 matches the profiles_name_ok check in db/004
    if (!name || name.length > 50 || HIDDEN_CHARS.test(name)) {
      return res
        .status(422)
        .json({ message: "Name must be 1 to 50 characters" });
    }

    const profile = await updateProfileName(name, res.locals.userId);

    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const body: RenameProfileResponse = { profile };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function setStudyTime(req: Request, res: Response) {
  try {
    const studyTime = parseShortText(req.body?.study_time, 100);

    if (studyTime === undefined) {
      return res
        .status(422)
        .json({ message: "Keep your study time to one line of up to 100 characters." });
    }

    const profile = await updateProfileStudyTime(studyTime, res.locals.userId);

    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const body: StudyTimeResponse = { profile };
    return res.status(200).json(body);
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function deleteAccount(_req: Request, res: Response) {
  try {
    const userId = res.locals.userId;

    // collected before the rows go; the folder listing also catches abandoned uploads
    const paths = new Set(await findProofPaths(userId));
    // best effort: a storage outage must not block deleting the account
    try {
      for (const path of await listUserProofs(userId)) paths.add(path);
    } catch (err) {
      console.error(err);
    }

    // auth.users -> profiles cascades to every row the user owns
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw error;

    await removeProofs([...paths]);
    return res.status(204).end();
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}
