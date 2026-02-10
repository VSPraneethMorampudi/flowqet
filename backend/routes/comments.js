import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { getComments, createComment } from "../controllers/comments.controller.js";

const router = express.Router();

router.get("/", requireAuth, getComments);
router.post("/", requireAuth, createComment);

export default router;
