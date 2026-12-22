import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { friendRequestLimiter, searchLimiter, writeLimiter } from "../middleware/rateLimit";
import {
  searchUsers,
  listFriends,
  sendRequest,
  respondToRequest,
  removeFriendship,
} from "./friends.controller";

const router = Router();

router.use(requireAuth);
router.use(writeLimiter);
router.get("/search", searchLimiter, searchUsers);
router.get("/", listFriends);
router.post("/requests", friendRequestLimiter, sendRequest);
router.patch("/requests/:id", respondToRequest);
router.delete("/:id", removeFriendship);

export default router;
