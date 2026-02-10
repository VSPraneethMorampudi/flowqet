import { QueryTypes } from "sequelize";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import sequelize from "../config/db.js";
import { badRequest, ok, serverError, forbidden, notFound } from "../utils/response.js";

const chatUploadDir = path.join(process.cwd(), "uploads", "chat");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export async function getMessages(req, res) {
  const currentUser = req.user;
  const otherUserId = req.query.userId || "";
  const groupId = req.query.groupId || "";

  try {
    if (groupId) {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const offset = req.query.offset ? Number(req.query.offset) : 0;

      const member = await sequelize.query(
        "SELECT id FROM group_members WHERE groupId = ? AND userId = ?",
        { replacements: [groupId, currentUser.id], type: QueryTypes.SELECT }
      );
      if (!member.length) return forbidden(res, "You are not a member of this group");

      const messages = await sequelize.query(
        `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar,
                ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
         FROM messages m
         INNER JOIN users u ON m.senderId = u.id
         LEFT JOIN message_attachments ma ON m.id = ma.messageId
         WHERE m.groupId = ?
         ORDER BY m.createdAt DESC
         LIMIT ? OFFSET ?`,
        { replacements: [groupId, limit, offset], type: QueryTypes.SELECT }
      );

      return ok(res, messages);
    }

    if (!otherUserId) {
      const userIds = await sequelize.query(
        `SELECT DISTINCT
          CASE WHEN senderId = ? THEN recipientId ELSE senderId END as userId
        FROM messages
        WHERE (senderId = ? OR recipientId = ?) AND groupId IS NULL
        AND (CASE WHEN senderId = ? THEN recipientId ELSE senderId END) IS NOT NULL`,
        { replacements: [currentUser.id, currentUser.id, currentUser.id, currentUser.id], type: QueryTypes.SELECT }
      );

      const conversations = [];
      for (const row of userIds) {
        const userId = row.userId;
        if (!userId || userId === currentUser.id) continue;

        const users = await sequelize.query("SELECT id, name, email, avatarUrl, role FROM users WHERE id = ?", {
          replacements: [userId],
          type: QueryTypes.SELECT,
        });
        const user = users[0];
        if (!user) continue;

        const lastMsg = await sequelize.query(
          `SELECT content, createdAt FROM messages
           WHERE ((senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?))
           AND groupId IS NULL
           ORDER BY createdAt DESC LIMIT 1`,
          { replacements: [currentUser.id, userId, userId, currentUser.id], type: QueryTypes.SELECT }
        );

        const unread = await sequelize.query(
          `SELECT COUNT(*) as unreadCount FROM messages
           WHERE recipientId = ? AND senderId = ? AND isRead = 0 AND groupId IS NULL`,
          { replacements: [currentUser.id, userId], type: QueryTypes.SELECT }
        );

        conversations.push({
          userId,
          id: user.id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl,
          role: user.role,
          lastMessage: lastMsg[0]?.content || null,
          lastMessageTime: lastMsg[0]?.createdAt || null,
          unreadCount: Number(unread[0]?.unreadCount || 0),
        });
      }

      conversations.sort((a, b) => String(b.lastMessageTime || "").localeCompare(String(a.lastMessageTime || "")));
      return ok(res, conversations);
    }

    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const messages = await sequelize.query(
      `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar,
              ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
       FROM messages m
       INNER JOIN users u ON m.senderId = u.id
       LEFT JOIN message_attachments ma ON m.id = ma.messageId
       WHERE ((m.senderId = ? AND m.recipientId = ?) OR (m.senderId = ? AND m.recipientId = ?))
         AND m.groupId IS NULL
       ORDER BY m.createdAt DESC
       LIMIT ? OFFSET ?`,
      { replacements: [currentUser.id, otherUserId, otherUserId, currentUser.id, limit, offset], type: QueryTypes.SELECT }
    );

    await sequelize.query(
      "UPDATE messages SET isRead = 1 WHERE recipientId = ? AND senderId = ? AND isRead = 0 AND groupId IS NULL",
      { replacements: [currentUser.id, otherUserId], type: QueryTypes.UPDATE }
    );

    return ok(res, messages);
  } catch (err) {
    return serverError(res, "Failed to load messages");
  }
}

export async function uploadChatFile(req, res) {
  if (!req.file) return badRequest(res, "No file uploaded");

  try {
    ensureDir(chatUploadDir);
    const originalName = req.file.originalname;
    const extension = String(originalName).split(".").pop()?.toLowerCase() || "bin";
    const filename = `${req.user.id}_${Date.now()}_${crypto.randomBytes(8).toString("hex")}.${extension}`;
    const targetPath = path.join(chatUploadDir, filename);
    fs.renameSync(req.file.path, targetPath);

    const stats = fs.statSync(targetPath);
    const fileSize = stats.size;
    const mimeType = req.file.mimetype || "application/octet-stream";

    const webPath = `/uploads/chat/${filename}`;

    return ok(res, {
      success: true,
      fileName: originalName,
      filePath: webPath,
      fileSize,
      mimeType,
    });
  } catch (err) {
    return serverError(res, "Failed to save uploaded file");
  }
}

export async function sendMessage(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  const recipientId = data.recipientId || "";
  const groupId = data.groupId || "";

  if (!recipientId && !groupId) return badRequest(res, "Recipient ID or Group ID is required");

  try {
    if (recipientId) {
      const recipient = await sequelize.query("SELECT id FROM users WHERE id = ?", {
        replacements: [recipientId],
        type: QueryTypes.SELECT,
      });
      if (!recipient.length) return notFound(res, "Recipient not found");
    }

    if (groupId) {
      const membership = await sequelize.query("SELECT id FROM group_members WHERE groupId = ? AND userId = ?", {
        replacements: [groupId, currentUser.id],
        type: QueryTypes.SELECT,
      });
      if (!membership.length) return forbidden(res, "You are not a member of this group");
    }

    const messageId = `msg${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;
    const content = data.content || "";
    const messageType = data.messageType || "text";

    await sequelize.query(
      "INSERT INTO messages (id, senderId, recipientId, groupId, content, messageType, createdAt) VALUES (?, ?, ?, ?, ?, ?, NOW())",
      {
        replacements: [messageId, currentUser.id, recipientId || null, groupId || null, content, messageType],
        type: QueryTypes.INSERT,
      }
    );

    if (data.filePath && data.fileName) {
      const attachmentId = `att${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;
      await sequelize.query(
        "INSERT INTO message_attachments (id, messageId, fileName, filePath, fileSize, mimeType, createdAt) VALUES (?, ?, ?, ?, ?, ?, NOW())",
        {
          replacements: [attachmentId, messageId, data.fileName, data.filePath, data.fileSize || 0, data.mimeType || ""],
          type: QueryTypes.INSERT,
        }
      );
    }

    const message = await sequelize.query(
      `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar,
              ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
       FROM messages m
       INNER JOIN users u ON m.senderId = u.id
       LEFT JOIN message_attachments ma ON m.id = ma.messageId
       WHERE m.id = ?`,
      { replacements: [messageId], type: QueryTypes.SELECT }
    );

    return ok(res, message[0] || null);
  } catch (err) {
    return serverError(res, "Failed to send message");
  }
}
