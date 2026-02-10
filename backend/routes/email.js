import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { sendLeaveLetter } from "../controllers/email.controller.js";

const router = express.Router();
router.post("/leave-letter", requireAuth, sendLeaveLetter);
export default router;
