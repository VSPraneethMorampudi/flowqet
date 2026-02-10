import express from "express";
import { requireRole } from "../middleware/auth.js";
import { getAuditLogs } from "../controllers/audit.controller.js";

const router = express.Router();
router.get("/", requireRole(["Admin", "Auditor"]), getAuditLogs);
export default router;
