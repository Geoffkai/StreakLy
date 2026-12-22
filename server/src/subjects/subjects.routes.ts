import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  listSubjects,
  addSubject,
  renameSubject,
  setSubjectArchived,
} from "./subjects.controller";

const router = Router();

// Runs before every route below and sets res.locals.userId for the controllers.
router.use(requireAuth);
router.use(writeLimiter);
router.get("/", listSubjects);
router.post("/", addSubject);
router.patch("/:id", renameSubject);
router.patch("/:id/archived", setSubjectArchived);

export default router;
