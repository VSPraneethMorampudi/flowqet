import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { Validators } from "../utils/validators.js";
import { badRequest, ok, serverError, forbidden } from "../utils/response.js";
import { sendNotificationEmail } from "../utils/email.js";

export async function getComments(req, res) {
  const currentUser = req.user;
  const ticketId = req.query.ticketId || null;

  try {
    let comments = [];
    if (ticketId) {
      if (!Validators.validateId(ticketId)) return badRequest(res, "Invalid ticket ID");

      const access = await sequelize.query(
        "SELECT id FROM tickets WHERE id = ? AND (assigneeId = ? OR reporterId = ? OR ? IN ('Admin','Manager','TeamLead'))",
        { replacements: [ticketId, currentUser.id, currentUser.id, currentUser.role], type: QueryTypes.SELECT }
      );
      if (!access.length) return forbidden(res, "Access denied to this ticket");

      comments = await sequelize.query("SELECT * FROM comments WHERE ticketId = ? ORDER BY createdAt ASC", {
        replacements: [ticketId],
        type: QueryTypes.SELECT,
      });
    } else {
      if (["Admin", "Manager", "TeamLead"].includes(currentUser.role)) {
        comments = await sequelize.query("SELECT * FROM comments ORDER BY createdAt DESC", { type: QueryTypes.SELECT });
      } else {
        comments = await sequelize.query(
          "SELECT c.* FROM comments c INNER JOIN tickets t ON c.ticketId = t.id WHERE t.assigneeId = ? OR t.reporterId = ? ORDER BY c.createdAt DESC",
          { replacements: [currentUser.id, currentUser.id], type: QueryTypes.SELECT }
        );
      }
    }

    return ok(res, comments);
  } catch (err) {
    return serverError(res, "Failed to load comments");
  }
}

export async function createComment(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  const required = Validators.validateRequired(data, ["ticketId", "text"]);
  if (required.length) return badRequest(res, `Missing required fields: ${required.join(", ")}`);

  const text = Validators.sanitizeString(data.text);
  if (!text) return badRequest(res, "Comment text cannot be empty");

  try {
    const id = data.id || `c${Date.now()}`;
    await sequelize.query("INSERT INTO comments (id, ticketId, userId, text) VALUES (?, ?, ?, ?)", {
      replacements: [id, data.ticketId, currentUser.id, text],
      type: QueryTypes.INSERT,
    });

    try {
      const tickets = await sequelize.query("SELECT * FROM tickets WHERE id = ?", {
        replacements: [data.ticketId],
        type: QueryTypes.SELECT,
      });
      const ticket = tickets[0];
      if (ticket) {
        const commenterRows = await sequelize.query("SELECT name FROM users WHERE id = ?", {
          replacements: [currentUser.id],
          type: QueryTypes.SELECT,
        });
        const commenterName = commenterRows[0]?.name || "Someone";

        const usersToNotify = [];
        if (ticket.assigneeId && ticket.assigneeId !== currentUser.id) usersToNotify.push(ticket.assigneeId);
        if (ticket.reporterId && ticket.reporterId !== currentUser.id && ticket.reporterId !== ticket.assigneeId) {
          usersToNotify.push(ticket.reporterId);
        }

        for (const notifyUserId of usersToNotify) {
          const notifyRows = await sequelize.query(
            "SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?",
            { replacements: [notifyUserId], type: QueryTypes.SELECT }
          );
          const notifyUser = notifyRows[0];
          if (notifyUser && (notifyUser.emailNotificationsEnabled ?? 1) === 1) {
            const ticketUrl = `https://flowqet.crafttori.com/tickets?ticket=${ticket.id}`;
            await sendNotificationEmail(
              notifyUser.email,
              notifyUser.name,
              "New Comment",
              `New comment on ${ticket.key}`,
              `${commenterName} commented on ticket ${ticket.key}: ${ticket.title}`,
              ticket.key,
              ticketUrl
            );
          }
        }
      }
    } catch (_err) {
      // ignore email errors
    }

    return res.status(201).json({ success: true, id });
  } catch (err) {
    return serverError(res, "Failed to create comment");
  }
}
