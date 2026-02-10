import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getTickets, createTicket, updateTicket, deleteTicket } from "../controllers/tickets.controller.js";

const router = express.Router();

router.get("/", requireAuth, getTickets);
router.post("/", requireAuth, createTicket);
router.put("/", requireAuth, updateTicket);
router.delete("/:id", requireRole(["Admin", "Manager"]), deleteTicket);

export default router;
