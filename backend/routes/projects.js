import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getProjects, createProject, updateProject, deleteProject } from "../controllers/projects.controller.js";

const router = express.Router();

router.get("/", requireAuth, getProjects);
router.post("/", requireRole(["Admin", "Manager"]), createProject);
router.put("/", requireRole(["Admin", "Manager"]), updateProject);
router.delete("/:id", requireRole(["Admin"]), deleteProject);

export default router;
