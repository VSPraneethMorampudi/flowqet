import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  verifyToken,
  login,
  loginWithPin,
  checkEmail,
  resetPassword,
  setPin,
  verifyPin,
  sendPasswordOtp,
  verifyPasswordOtp,
  changePassword,
} from "../controllers/users.controller.js";

const router = express.Router();

router.get("/verify", requireAuth, verifyToken);
router.post("/login", login);
router.post("/login-pin", loginWithPin);
router.post("/check-email", checkEmail);
router.post("/reset-password", resetPassword);
router.post("/set-pin", requireAuth, setPin);
router.post("/verify-pin", requireAuth, verifyPin);
router.post("/send-password-otp", requireAuth, sendPasswordOtp);
router.post("/verify-password-otp", requireAuth, verifyPasswordOtp);
router.post("/change-password", requireAuth, changePassword);

export default router;
