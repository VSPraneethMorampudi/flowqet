import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { ok, serverError } from "../utils/response.js";

export async function getAuditLogs(req, res) {
  const {
    actionType,
    entityType = "user",
    entityId,
    performedBy,
    targetUserId,
    startDate,
    endDate,
    limit = 100,
    offset = 0,
  } = req.query;

  try {
    let query = "SELECT * FROM audit_log WHERE 1=1";
    const params = [];

    if (actionType) {
      query += " AND actionType = ?";
      params.push(actionType);
    }
    if (entityType) {
      query += " AND entityType = ?";
      params.push(entityType);
    }
    if (entityId) {
      query += " AND entityId = ?";
      params.push(entityId);
    }
    if (performedBy) {
      query += " AND performedBy = ?";
      params.push(performedBy);
    }
    if (targetUserId) {
      query += " AND targetUserId = ?";
      params.push(targetUserId);
    }
    if (startDate) {
      query += " AND createdAt >= ?";
      params.push(startDate);
    }
    if (endDate) {
      query += " AND createdAt <= ?";
      params.push(endDate);
    }

    query += " ORDER BY createdAt DESC LIMIT ? OFFSET ?";
    params.push(Number(limit));
    params.push(Number(offset));

    const logs = await sequelize.query(query, { replacements: params, type: QueryTypes.SELECT });
    logs.forEach((log) => {
      if (log.changes) {
        try {
          log.changes = JSON.parse(log.changes);
        } catch (e) {
          // leave as-is
        }
      }
    });

    const countQuery = query.replace("SELECT *", "SELECT COUNT(*) as total").replace(/LIMIT \? OFFSET \?$/, "");
    const countParams = params.slice(0, -2);
    const totalRows = await sequelize.query(countQuery, { replacements: countParams, type: QueryTypes.SELECT });
    const total = totalRows[0]?.total || 0;

    return ok(res, { logs, total: Number(total), limit: Number(limit), offset: Number(offset) });
  } catch (err) {
    return serverError(res, "Failed to load audit logs");
  }
}
