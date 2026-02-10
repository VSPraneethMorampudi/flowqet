import express from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth.js";
import { getMessages, uploadChatFile, sendMessage } from "../controllers/messages.controller.js";

const router = express.Router();
const upload = multer({ dest: "uploads/tmp" });

router.get("/", requireAuth, getMessages);
router.post("/upload", requireAuth, upload.single("file"), uploadChatFile);
router.post("/", requireAuth, sendMessage);

export default router;
