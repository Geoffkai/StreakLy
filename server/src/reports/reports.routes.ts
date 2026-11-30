import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { getWeeklyReport } from "./reports.controller";

const router = Router();

router.use(requireAuth);
router.get("/weekly", getWeeklyReport);

export default router;
