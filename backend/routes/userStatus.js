import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { getUserStatus, updateUserStatus, getOnlineUsers } from "../controllers/userStatus.controller.js";

const router = express.Router();

router.get("/", requireAuth, getUserStatus);
router.get("/all", requireAuth, getOnlineUsers);
router.post("/", requireAuth, updateUserStatus);

export default router;
