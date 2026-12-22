import type { Request, Response } from "express";
import type {
  EstimationTrendResponse,
  WeeklyReportResponse,
} from "../contract/api";
import { findWeeklyReport, findEstimationTrend } from "./reports.model";
import { parseLocalDate } from "../lib/validation";

export async function getWeeklyReport(req: Request, res: Response) {
  try {
    // the client picks the week start, so its own week convention is respected
    const from = parseLocalDate(req.query.from);

    if (!from) {
      return res.status(422).json({ message: "from must be YYYY-MM-DD" });
    }

    const report = await findWeeklyReport(res.locals.userId, from);
    const body: WeeklyReportResponse = { report };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function getEstimationTrend(_req: Request, res: Response) {
  try {
    const subjects = await findEstimationTrend(res.locals.userId);
    const body: EstimationTrendResponse = { subjects };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}
