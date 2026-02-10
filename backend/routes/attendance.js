import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { getAttendance, checkAttendance, updateAttendance, getAttendanceStats } from "../controllers/attendance.controller.js";

const router = express.Router();

router.get("/", requireAuth, getAttendance);
router.get("/stats", requireAuth, getAttendanceStats);
router.post("/", requireAuth, checkAttendance);
router.put("/", requireAuth, updateAttendance);

export default router;
