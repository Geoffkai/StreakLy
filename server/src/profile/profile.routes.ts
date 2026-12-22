import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { writeLimiter } from "../middleware/rateLimit";
import {
  getProfile,
  renameProfile,
  deleteAccount,
} from "./profile.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/", getProfile);
router.patch("/", renameProfile);
router.delete("/", deleteAccount);

export default router;
