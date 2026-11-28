import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import {
  addSession,
  listSessions,
  setSessionShared,
  removeSession,
} from "./sessions.controller";

const router = Router();

router.use(requireAuth);
router.post("/", addSession);
router.get("/", listSessions);
router.patch("/:id/shared", setSessionShared);
router.delete("/:id", removeSession);

export default router;
