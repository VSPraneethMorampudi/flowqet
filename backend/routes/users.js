import express from "express";
import multer from "multer";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  getUsers,
  signup,
  approveUser,
  uploadAvatar,
  updateUser,
  deleteUser,
} from "../controllers/users.controller.js";

const router = express.Router();
const upload = multer({ dest: "uploads/tmp" });

router.get("/", requireAuth, getUsers);
router.post("/approve", requireRole(["Admin"]), approveUser);
router.post("/upload-avatar", requireAuth, upload.single("image"), uploadAvatar);
router.post("/", signup);
router.put("/", requireAuth, updateUser);
router.delete("/:id", requireRole(["Admin"]), deleteUser);

export default router;
