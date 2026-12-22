import type { Request, Response } from "express";
import type {
  CalendarResponse,
  StreakResponse,
  TopicProgressResponse,
} from "../contract/api";
import {
  findStreak,
  findCalendarDays,
  findTopicProgress,
} from "./progress.model";
import { parseLocalDate } from "../lib/validation";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function getStreak(req: Request, res: Response) {
  try {
    // the client's time zone decides "today", not the server's
    const today = parseLocalDate(req.query.today);

    if (!today) {
      return res.status(422).json({ message: "today must be YYYY-MM-DD" });
    }

    const streak = await findStreak(res.locals.userId, today);
    const body: StreakResponse = { streak };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function getCalendar(req: Request, res: Response) {
  try {
    const from = parseLocalDate(req.query.from);
    const to = parseLocalDate(req.query.to);

    if (!from || !to || from > to) {
      return res
        .status(422)
        .json({ message: "from and to must be YYYY-MM-DD, from <= to" });
    }

    // cap at one year (366 days counting both ends) so one request can't scan everything
    if (Date.parse(to) - Date.parse(from) > 365 * DAY_MS) {
      return res.status(422).json({ message: "Range must be 366 days or less" });
    }

    const days = await findCalendarDays(res.locals.userId, from, to);
    const body: CalendarResponse = { days };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function getTopicProgress(_req: Request, res: Response) {
  try {
    const topics = await findTopicProgress(res.locals.userId);
    const body: TopicProgressResponse = { topics };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}
