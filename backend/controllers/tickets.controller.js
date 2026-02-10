import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { Validators } from "../utils/validators.js";
import { badRequest, ok, serverError } from "../utils/response.js";
import { sendNotificationEmail } from "../utils/email.js";

export async function getTickets(req, res) {
  const currentUser = req.user;
  try {
    let tickets = [];
    if (["Admin", "Manager", "TeamLead"].includes(currentUser.role)) {
      tickets = await sequelize.query("SELECT * FROM tickets ORDER BY createdAt DESC", { type: QueryTypes.SELECT });
    } else {
      tickets = await sequelize.query(
        "SELECT * FROM tickets WHERE assigneeId = ? OR reporterId = ? ORDER BY createdAt DESC",
        { replacements: [currentUser.id, currentUser.id], type: QueryTypes.SELECT }
      );
    }

    tickets = tickets.map((t) => ({
      ...t,
      tags: t.tags ? JSON.parse(t.tags) : [],
    }));

    return ok(res, tickets);
  } catch (err) {
    return serverError(res, "Failed to load tickets");
  }
}

export async function createTicket(req, res) {
  const data = req.body || {};
  const required = Validators.validateRequired(data, ["projectId", "key", "title", "reporterId"]);
  if (required.length) return badRequest(res, `Missing required fields: ${required.join(", ")}`);

  const title = Validators.sanitizeString(data.title);
  const description = data.description ? Validators.sanitizeString(data.description) : null;
  let status = data.status || "Backlog";
  let priority = data.priority || "Medium";
  let type = data.type || "Task";
  if (!Validators.validateTicketStatus(status)) status = "Backlog";
  if (!Validators.validateTicketPriority(priority)) priority = "Medium";
  if (!Validators.validateTicketType(type)) type = "Task";

  const tags = Array.isArray(data.tags) ? Validators.sanitizeStringArray(data.tags) : [];
  const id = data.id || `t${Date.now()}`;

  try {
    await sequelize.query(
      "INSERT INTO tickets (id, projectId, `key`, title, description, status, priority, type, assigneeId, reporterId, tags, estimate, dueDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      {
        replacements: [
          id,
          data.projectId,
          Validators.sanitizeString(data.key),
          title,
          description,
          status,
          priority,
          type,
          data.assigneeId || null,
          data.reporterId,
          JSON.stringify(tags),
          data.estimate ? Number(data.estimate) : null,
          data.dueDate || null,
        ],
        type: QueryTypes.INSERT,
      }
    );

    if (data.assigneeId) {
      try {
        const assignees = await sequelize.query(
          "SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?",
          { replacements: [data.assigneeId], type: QueryTypes.SELECT }
        );
        const assignee = assignees[0];
        if (assignee && (assignee.emailNotificationsEnabled ?? 1) === 1) {
          const ticketUrl = `https://flowqet.crafttori.com/tickets?ticket=${id}`;
          await sendNotificationEmail(
            assignee.email,
            assignee.name,
            "New Ticket Assignment",
            `You've been assigned to ${Validators.sanitizeString(data.key)}`,
            `You have been assigned to ticket ${Validators.sanitizeString(data.key)}: ${title}`,
            Validators.sanitizeString(data.key),
            ticketUrl
          );
        }
      } catch (_err) {
        // ignore email errors
      }
    }

    return res.status(201).json({ success: true, id });
  } catch (err) {
    return serverError(res, "Failed to create ticket");
  }
}

export async function updateTicket(req, res) {
  const data = req.body || {};
  if (!data.id) return badRequest(res, "Ticket ID is required");

  const title = Validators.sanitizeString(data.title);
  const description = data.description ? Validators.sanitizeString(data.description) : null;
  const status = data.status || "Backlog";
  const priority = data.priority || "Medium";
  const type = data.type || "Task";

  if (!Validators.validateTicketStatus(status)) return badRequest(res, "Invalid ticket status");
  if (!Validators.validateTicketPriority(priority)) return badRequest(res, "Invalid ticket priority");
  if (!Validators.validateTicketType(type)) return badRequest(res, "Invalid ticket type");

  const tags = Array.isArray(data.tags) ? Validators.sanitizeStringArray(data.tags) : [];

  try {
    const oldTicket = await sequelize.query("SELECT assigneeId, status FROM tickets WHERE id = ?", {
      replacements: [data.id],
      type: QueryTypes.SELECT,
    });

    await sequelize.query(
      "UPDATE tickets SET projectId=?, `key`=?, title=?, description=?, status=?, priority=?, type=?, assigneeId=?, reporterId=?, tags=?, estimate=?, dueDate=? WHERE id=?",
      {
        replacements: [
          data.projectId,
          Validators.sanitizeString(data.key),
          title,
          description,
          status,
          priority,
          type,
          data.assigneeId || null,
          data.reporterId,
          JSON.stringify(tags),
          data.estimate ? Number(data.estimate) : null,
          data.dueDate || null,
          data.id,
        ],
        type: QueryTypes.UPDATE,
      }
    );

    const previous = oldTicket[0] || {};
    const newAssigneeId = data.assigneeId || null;
    try {
      if (newAssigneeId && newAssigneeId !== previous.assigneeId) {
        const assignees = await sequelize.query(
          "SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?",
          { replacements: [newAssigneeId], type: QueryTypes.SELECT }
        );
        const assignee = assignees[0];
        if (assignee && (assignee.emailNotificationsEnabled ?? 1) === 1) {
          const ticketUrl = `https://flowqet.crafttori.com/tickets?ticket=${data.id}`;
          await sendNotificationEmail(
            assignee.email,
            assignee.name,
            "Ticket Assignment",
            `You've been assigned to ${Validators.sanitizeString(data.key)}`,
            `You have been assigned to ticket ${Validators.sanitizeString(data.key)}: ${title}`,
            Validators.sanitizeString(data.key),
            ticketUrl
          );
        }
      }

      if (status === "Done" && previous.status !== "Done" && newAssigneeId) {
        const assignees = await sequelize.query(
          "SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?",
          { replacements: [newAssigneeId], type: QueryTypes.SELECT }
        );
        const assignee = assignees[0];
        if (assignee && (assignee.emailNotificationsEnabled ?? 1) === 1) {
          const ticketUrl = `https://flowqet.crafttori.com/tickets?ticket=${data.id}`;
          await sendNotificationEmail(
            assignee.email,
            assignee.name,
            "Ticket Completed",
            `Ticket ${Validators.sanitizeString(data.key)} marked as Done`,
            `Ticket ${Validators.sanitizeString(data.key)}: ${title} has been marked as Done.`,
            Validators.sanitizeString(data.key),
            ticketUrl
          );
        }
      }
    } catch (_err) {
      // ignore email errors
    }

    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to update ticket");
  }
}

export async function deleteTicket(req, res) {
  const id = req.params.id;
  if (!id || !Validators.validateId(id)) return badRequest(res, "Invalid ticket ID");

  try {
    await sequelize.query("DELETE FROM tickets WHERE id = ?", {
      replacements: [id],
      type: QueryTypes.DELETE,
    });
    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to delete ticket");
  }
}
