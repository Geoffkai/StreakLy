import type { Request, Response } from "express";
import type {
  PlanItemResponse,
  PlanResponse,
} from "../contract/api";
import { findPlanItems, addPlanItem, deletePlanItem } from "./plans.model";
import { parseLocalDate } from "../lib/validation";
import { isDuplicate, isInvalidId } from "../lib/dbErrors";

export async function getPlan(req: Request<{ date: string }>, res: Response) {
  try {
    const date = parseLocalDate(req.params.date);

    if (!date) {
      return res.status(422).json({ message: "Date must be YYYY-MM-DD" });
    }

    const items = await findPlanItems(res.locals.userId, date);
    const sum = items.reduce((total, item) => total + item.estimated_hours, 0);

    // hours have at most 2 decimals; rounding drops float noise like 0.30000000000000004
    const totalHours = Math.round(sum * 100) / 100;

    const body: PlanResponse = {
      plan: { date, items, total_estimated_hours: totalHours },
    };
    return res.status(200).json(body);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function addItem(req: Request<{ date: string }>, res: Response) {
  try {
    const date = parseLocalDate(req.params.date);
    const topicId = req.body?.topic_id;

    if (!date || typeof topicId !== "string") {
      return res.status(422).json({ message: "Wrong or invalid plan format" });
    }

    const item = await addPlanItem(res.locals.userId, date, topicId);

    if (!item) {
      return res.status(404).json({ message: "No match found" });
    }

    const body: PlanItemResponse = { item };
    return res.status(201).json(body);
  } catch (error) {
    if (isDuplicate(error)) {
      return res.status(409).json({ message: "Topic is already in the plan" });
    }

    if (isInvalidId(error)) {
      return res.status(404).json({ message: "No match found" });
    }

    console.error(error);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  }
}

export async function removeItem(
  req: Request<{ date: string; topicId: string }>,
  res: Response,
) {
  try {
    const date = parseLocalDate(req.params.date);

    if (!date) {
      return res.status(422).json({ message: "Date must be YYYY-MM-DD" });
    }

    const deleted = await deletePlanItem(
      res.locals.userId,
      date,
      req.params.topicId,
    );

    if (!deleted) {
      return res.status(404).json({ message: "No match found" });
    }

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
