import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import { getWeeklyReport, getEstimationTrend } from "./reports.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/weekly", getWeeklyReport);
router.get("/estimation-trend", getEstimationTrend);

export default router;
