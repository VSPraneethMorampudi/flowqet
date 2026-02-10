import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { getGroups, createGroup, addGroupMember } from "../controllers/groups.controller.js";

const router = express.Router();

router.get("/", requireAuth, getGroups);
router.get("/:id", requireAuth, getGroups);
router.post("/", requireAuth, createGroup);
router.post("/add-member", requireAuth, addGroupMember);

export default router;
