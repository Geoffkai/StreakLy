import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  addSession,
  listSessions,
  setSessionShared,
  setSessionDuration,
  removeSession,
  startProofUpload,
  setSessionProof,
  removeSessionProof,
} from "./sessions.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.post("/", addSession);
router.get("/", listSessions);
router.patch("/:id/shared", setSessionShared);
router.patch("/:id/duration", setSessionDuration);
router.delete("/:id", removeSession);
router.post("/:id/proof-upload", startProofUpload);
router.put("/:id/proof", setSessionProof);
router.delete("/:id/proof", removeSessionProof);

export default router;
