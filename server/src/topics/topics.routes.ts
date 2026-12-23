import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  listTopics,
  addTopic,
  editTopic,
  setTopicArchived,
  setTopicStudyUrl,
  setTopicNextNote,
} from "./topics.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/", listTopics);
router.post("/", addTopic);
router.patch("/:id", editTopic);
router.patch("/:id/archived", setTopicArchived);
router.patch("/:id/study-url", setTopicStudyUrl);
router.patch("/:id/next-note", setTopicNextNote);

export default router;
