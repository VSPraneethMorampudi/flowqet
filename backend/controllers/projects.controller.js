import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { Validators } from "../utils/validators.js";
import { badRequest, ok, serverError, forbidden } from "../utils/response.js";

export async function getProjects(req, res) {
  const currentUser = req.user;
  try {
    let projects = [];
    if (["Admin", "Manager"].includes(currentUser.role)) {
      projects = await sequelize.query("SELECT * FROM projects ORDER BY createdAt DESC", { type: QueryTypes.SELECT });
    } else {
      projects = await sequelize.query(
        "SELECT DISTINCT p.* FROM projects p INNER JOIN tickets t ON p.id = t.projectId WHERE t.assigneeId = ? OR t.reporterId = ? ORDER BY p.createdAt DESC",
        { replacements: [currentUser.id, currentUser.id], type: QueryTypes.SELECT }
      );
    }
    return ok(res, projects);
  } catch (err) {
    return serverError(res, "Failed to load projects");
  }
}

export async function createProject(req, res) {
  const data = req.body || {};
  const required = Validators.validateRequired(data, ["name", "key"]);
  if (required.length) return badRequest(res, `Missing required fields: ${required.join(", ")}`);

  const name = Validators.sanitizeString(data.name);
  const key = Validators.sanitizeString(data.key);
  let color = data.color ? Validators.sanitizeString(data.color) : "#3B82F6";
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) color = "#3B82F6";
  const description = data.description ? Validators.sanitizeString(data.description) : null;

  try {
    const existing = await sequelize.query("SELECT id FROM projects WHERE `key` = ?", {
      replacements: [key],
      type: QueryTypes.SELECT,
    });
    if (existing.length) return res.status(409).json({ error: "Project key already exists" });

    const id = data.id || `p${Date.now()}`;
    await sequelize.query("INSERT INTO projects (id, name, `key`, description, color) VALUES (?, ?, ?, ?, ?)", {
      replacements: [id, name, key, description, color],
      type: QueryTypes.INSERT,
    });

    return res.status(201).json({ success: true, id });
  } catch (err) {
    return serverError(res, "Failed to create project");
  }
}

export async function updateProject(req, res) {
  const data = req.body || {};
  if (!data.id) return badRequest(res, "Project ID is required");

  const name = Validators.sanitizeString(data.name);
  const key = Validators.sanitizeString(data.key);
  let color = data.color ? Validators.sanitizeString(data.color) : "#3B82F6";
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) color = "#3B82F6";
  const description = data.description ? Validators.sanitizeString(data.description) : null;

  try {
    const existing = await sequelize.query("SELECT id FROM projects WHERE `key` = ? AND id != ?", {
      replacements: [key, data.id],
      type: QueryTypes.SELECT,
    });
    if (existing.length) return res.status(409).json({ error: "Project key already exists" });

    await sequelize.query("UPDATE projects SET name = ?, `key` = ?, description = ?, color = ? WHERE id = ?", {
      replacements: [name, key, description, color, data.id],
      type: QueryTypes.UPDATE,
    });
    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to update project");
  }
}

export async function deleteProject(req, res) {
  const id = req.params.id;
  if (!id || !Validators.validateId(id)) return badRequest(res, "Invalid project ID");

  try {
    await sequelize.query("DELETE FROM projects WHERE id = ?", {
      replacements: [id],
      type: QueryTypes.DELETE,
    });
    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to delete project");
  }
}
