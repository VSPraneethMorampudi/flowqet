import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { ok, serverError, badRequest } from "../utils/response.js";

export async function getUserStatus(req, res) {
  const currentUser = req.user;
  const userId = req.query.userId || currentUser.id;

  try {
    let statusRows = await sequelize.query(
      "SELECT us.*, u.name, u.email, u.avatarUrl FROM user_status us INNER JOIN users u ON us.userId = u.id WHERE us.userId = ?",
      { replacements: [userId], type: QueryTypes.SELECT }
    );

    let status = statusRows[0];
    if (!status) {
      await sequelize.query(
        "INSERT INTO user_status (userId, status, lastSeen) VALUES (?, 'offline', NOW())",
        { replacements: [userId], type: QueryTypes.INSERT }
      );
      statusRows = await sequelize.query(
        "SELECT us.*, u.name, u.email, u.avatarUrl FROM user_status us INNER JOIN users u ON us.userId = u.id WHERE us.userId = ?",
        { replacements: [userId], type: QueryTypes.SELECT }
      );
      status = statusRows[0];
    }

    return ok(res, status);
  } catch (err) {
    return serverError(res, "Failed to load user status");
  }
}

export async function updateUserStatus(req, res) {
  const currentUser = req.user;
  const { status, statusMessage } = req.body || {};
  const valid = ["online", "offline", "away", "out_of_office"];
  if (!valid.includes(status)) return badRequest(res, "Invalid status");

  try {
    await sequelize.query(
      `INSERT INTO user_status (userId, status, statusMessage, lastSeen)
       VALUES (?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE status = VALUES(status), statusMessage = VALUES(statusMessage), lastSeen = NOW()`,
      { replacements: [currentUser.id, status, statusMessage || null], type: QueryTypes.INSERT }
    );

    const statusRows = await sequelize.query(
      "SELECT us.*, u.name, u.email, u.avatarUrl FROM user_status us INNER JOIN users u ON us.userId = u.id WHERE us.userId = ?",
      { replacements: [currentUser.id], type: QueryTypes.SELECT }
    );

    return ok(res, statusRows[0]);
  } catch (err) {
    return serverError(res, "Failed to update user status");
  }
}

export async function getOnlineUsers(req, res) {
  try {
    const onlineUsers = await sequelize.query(
      `SELECT us.*, u.name, u.email, u.avatarUrl, u.role
       FROM user_status us
       INNER JOIN users u ON us.userId = u.id
       WHERE us.status = 'online' AND u.status = 'active' AND u.deletedAt IS NULL
       ORDER BY us.lastSeen DESC`,
      { type: QueryTypes.SELECT }
    );
    return ok(res, onlineUsers);
  } catch (err) {
    return serverError(res, "Failed to load online users");
  }
}
