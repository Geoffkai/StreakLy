import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import { getPlan, addItem, removeItem } from "./plans.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/:date", getPlan);
router.post("/:date/items", addItem);
router.delete("/:date/items/:topicId", removeItem);

export default router;
