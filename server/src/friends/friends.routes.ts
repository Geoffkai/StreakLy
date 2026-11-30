import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import {
  searchUsers,
  listFriends,
  sendRequest,
  respondToRequest,
  removeFriendship,
} from "./friends.controller";

const router = Router();

router.use(requireAuth);
router.get("/search", searchUsers);
router.get("/", listFriends);
router.post("/requests", sendRequest);
router.patch("/requests/:id", respondToRequest);
router.delete("/:id", removeFriendship);

export default router;
