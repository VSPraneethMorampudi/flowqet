import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { badRequest, ok, serverError, forbidden, notFound } from "../utils/response.js";

export async function getGroups(req, res) {
  const currentUser = req.user;
  const groupId = req.params.id || null;

  try {
    if (groupId) {
      const groups = await sequelize.query(
        `SELECT g.*, (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount
         FROM chat_groups g
         INNER JOIN group_members gm ON g.id = gm.groupId
         WHERE g.id = ? AND gm.userId = ?`,
        { replacements: [groupId, currentUser.id], type: QueryTypes.SELECT }
      );
      const group = groups[0];
      if (!group) return notFound(res, "Group not found");

      const members = await sequelize.query(
        `SELECT u.id, u.name, u.email, u.avatarUrl, u.role, gm.role as memberRole, gm.joinedAt
         FROM group_members gm
         INNER JOIN users u ON gm.userId = u.id
         WHERE gm.groupId = ?
         ORDER BY gm.joinedAt ASC`,
        { replacements: [groupId], type: QueryTypes.SELECT }
      );

      group.members = members;
      return ok(res, group);
    }

    const groups = await sequelize.query(
      `SELECT g.*, 
          (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount,
          (SELECT content FROM messages m WHERE m.groupId = g.id ORDER BY m.createdAt DESC LIMIT 1) as lastMessage,
          (SELECT createdAt FROM messages m WHERE m.groupId = g.id ORDER BY m.createdAt DESC LIMIT 1) as lastMessageTime
       FROM chat_groups g
       INNER JOIN group_members gm ON g.id = gm.groupId
       WHERE gm.userId = ?
       ORDER BY lastMessageTime DESC, g.createdAt DESC`,
      { replacements: [currentUser.id], type: QueryTypes.SELECT }
    );

    return ok(res, groups);
  } catch (err) {
    return serverError(res, "Failed to load groups");
  }
}

export async function createGroup(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  if (!data.name) return badRequest(res, "Group name is required");

  try {
    const groupId = `grp${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    await sequelize.query(
      "INSERT INTO chat_groups (id, name, description, createdBy, createdAt) VALUES (?, ?, ?, ?, NOW())",
      { replacements: [groupId, data.name, data.description || null, currentUser.id], type: QueryTypes.INSERT }
    );

    const memberId = `gm${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    await sequelize.query(
      "INSERT INTO group_members (id, groupId, userId, role, joinedAt) VALUES (?, ?, ?, ?, NOW())",
      { replacements: [memberId, groupId, currentUser.id, "admin"], type: QueryTypes.INSERT }
    );

    const memberIds = Array.isArray(data.memberIds) ? data.memberIds : [];
    for (const userId of memberIds) {
      if (userId === currentUser.id) continue;
      const mid = `gm${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
      await sequelize.query(
        "INSERT INTO group_members (id, groupId, userId, role, joinedAt) VALUES (?, ?, ?, 'member', NOW())",
        { replacements: [mid, groupId, userId], type: QueryTypes.INSERT }
      );
    }

    const groups = await sequelize.query(
      `SELECT g.*, (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount
       FROM chat_groups g WHERE g.id = ?`,
      { replacements: [groupId], type: QueryTypes.SELECT }
    );

    return ok(res, groups[0]);
  } catch (err) {
    return serverError(res, "Failed to create group");
  }
}

export async function addGroupMember(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  const { groupId, userId } = data;
  if (!groupId || !userId) return badRequest(res, "Group ID and User ID are required");

  try {
    const member = await sequelize.query(
      "SELECT role FROM group_members WHERE groupId = ? AND userId = ?",
      { replacements: [groupId, currentUser.id], type: QueryTypes.SELECT }
    );
    if (!member.length) return forbidden(res, "You are not a member of this group");

    const existing = await sequelize.query(
      "SELECT id FROM group_members WHERE groupId = ? AND userId = ?",
      { replacements: [groupId, userId], type: QueryTypes.SELECT }
    );
    if (existing.length) return badRequest(res, "User is already a member");

    const memberId = `gm${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    await sequelize.query(
      "INSERT INTO group_members (id, groupId, userId, role, joinedAt) VALUES (?, ?, ?, 'member', NOW())",
      { replacements: [memberId, groupId, userId], type: QueryTypes.INSERT }
    );

    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to add member");
  }
}
