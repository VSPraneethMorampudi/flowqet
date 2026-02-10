import express from "express";
import users from "./users.js";
import projects from "./projects.js";
import tickets from "./tickets.js";
import teams from "./teams.js";
import comments from "./comments.js";
import auth from "./auth.js";
import attendance from "./attendance.js";
import messages from "./messages.js";
import groups from "./groups.js";
import audit from "./audit.js";
import email from "./email.js";
import userStatus from "./userStatus.js";

const router = express.Router();

router.use("/users", users);
router.use("/projects", projects);
router.use("/tickets", tickets);
router.use("/teams", teams);
router.use("/comments", comments);
router.use("/auth", auth);
router.use("/attendance", attendance);
router.use("/messages", messages);
router.use("/groups", groups);
router.use("/audit", audit);
router.use("/email", email);
router.use("/user-status", userStatus);

export default router;
