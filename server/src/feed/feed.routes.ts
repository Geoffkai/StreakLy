import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { listFeed, setReaction, removeReaction } from "./feed.controller";

const router = Router();

router.use(requireAuth);
router.get("/", listFeed);
router.put("/:sessionId/reaction", setReaction);
router.delete("/:sessionId/reaction", removeReaction);

export default router;
