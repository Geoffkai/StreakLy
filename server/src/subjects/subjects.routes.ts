import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  listSubjects,
  addSubject,
  renameSubject,
  setSubjectArchived,
  importSubjectList,
  setSubjectExamDate,
} from "./subjects.controller";

const router = Router();

// Runs before every route below and sets res.locals.userId for the controllers.
router.use(requireAuth);
router.use(writeLimiter);
router.get("/", listSubjects);
router.post("/", addSubject);
router.post("/import", importSubjectList);
router.patch("/:id", renameSubject);
router.patch("/:id/archived", setSubjectArchived);
router.patch("/:id/exam-date", setSubjectExamDate);

export default router;
