import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { getTeams } from "../controllers/teams.controller.js";

const router = express.Router();
router.get("/", requireAuth, getTeams);
export default router;
