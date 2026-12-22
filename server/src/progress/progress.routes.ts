import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  getStreak,
  getCalendar,
  getTopicProgress,
} from "./progress.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/streak", getStreak);
router.get("/calendar", getCalendar);
router.get("/topics", getTopicProgress);

export default router;
