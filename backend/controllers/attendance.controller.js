import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { Validators } from "../utils/validators.js";
import { badRequest, ok, serverError, forbidden, notFound } from "../utils/response.js";

const OFFICE_LOCATIONS = [
  { name: "CHiPS CBD Naya Raipur", lat: 21.171085, lon: 81.771662, radius: 80 },
  { name: "CHiPS Civil Lines", lat: 21.24002342378984, lon: 81.64831339933444, radius: 80 },
];

function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadius * c;
}

function parseLocation(location) {
  if (!location) return null;
  const parts = String(location).split(",");
  if (parts.length !== 2) return null;
  const lat = Number(parts[0].trim());
  const lon = Number(parts[1].trim());
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  return { lat, lon };
}

function computeOfficeDistance(location) {
  const parsed = parseLocation(location);
  if (!parsed) return { location: location || null, distance: null, officeName: null, withinRange: true };

  let minDistance = Number.MAX_SAFE_INTEGER;
  let nearestOffice = null;
  for (const office of OFFICE_LOCATIONS) {
    const distance = haversineDistance(parsed.lat, parsed.lon, office.lat, office.lon);
    if (distance < minDistance) {
      minDistance = distance;
      nearestOffice = office;
    }
  }

  const maxRadius = 80;
  const withinRange = minDistance <= maxRadius;
  return {
    location,
    distance: Number.isFinite(minDistance) ? Number(minDistance.toFixed(2)) : null,
    officeName: nearestOffice?.name || null,
    withinRange,
    minDistance,
  };
}

export async function getAttendance(req, res) {
  const currentUser = req.user;
  let { userId, date, startDate, endDate } = req.query;

  if (!userId) userId = currentUser.id;
  if (userId !== currentUser.id && !["Admin", "Manager"].includes(currentUser.role)) {
    return forbidden(res, "You do not have permission to view this attendance");
  }

  try {
    let attendance = [];
    if (date) {
      attendance = await sequelize.query(
        "SELECT * FROM attendance WHERE userId = ? AND date = ? ORDER BY createdAt DESC",
        { replacements: [userId, date], type: QueryTypes.SELECT }
      );
    } else if (startDate && endDate) {
      attendance = await sequelize.query(
        "SELECT * FROM attendance WHERE userId = ? AND date BETWEEN ? AND ? ORDER BY date DESC, createdAt DESC",
        { replacements: [userId, startDate, endDate], type: QueryTypes.SELECT }
      );
    } else {
      attendance = await sequelize.query(
        "SELECT * FROM attendance WHERE userId = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) ORDER BY date DESC, createdAt DESC",
        { replacements: [userId], type: QueryTypes.SELECT }
      );
    }

    const normalized = attendance.map((record) => ({
      ...record,
      workingHours: record.workingHours ? Number(record.workingHours) : 0,
      breakDuration: record.breakDuration ? Number(record.breakDuration) : 0,
    }));

    return ok(res, normalized);
  } catch (err) {
    return serverError(res, "Failed to load attendance");
  }
}

export async function checkAttendance(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  const action = data.action;
  if (!action || !["check-in", "check-out"].includes(action)) {
    return badRequest(res, "Invalid action. Must be \"check-in\" or \"check-out\"");
  }

  const userId = currentUser.id;
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();

  try {
    if (action === "check-in") {
      const existing = await sequelize.query(
        "SELECT id, checkInTime FROM attendance WHERE userId = ? AND date = ?",
        { replacements: [userId, today], type: QueryTypes.SELECT }
      );
      if (existing[0]?.checkInTime) return badRequest(res, "Already checked in today");

      if (!data.location) return badRequest(res, "Location is required for check-in");

      const location = Validators.sanitizeString(data.location);
      const locationInfo = computeOfficeDistance(location);
      if (!locationInfo.withinRange) {
        return res.status(400).json({
          error: "Location out of range",
          message: `You are ${Math.round(locationInfo.minDistance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
          distance: Math.round(locationInfo.minDistance),
        });
      }

      let attendanceId = existing[0]?.id;
      if (attendanceId) {
        await sequelize.query(
          "UPDATE attendance SET checkInTime = ?, status = 'Present', location = ?, checkInLocation = ?, checkInDistance = ?, checkInOfficeName = ?, updatedAt = ? WHERE id = ?",
          {
            replacements: [
              now,
              "Present",
              location,
              locationInfo.location || null,
              locationInfo.distance || null,
              locationInfo.officeName || null,
              now,
              attendanceId,
            ],
            type: QueryTypes.UPDATE,
          }
        );
      } else {
        attendanceId = data.id || `att${Date.now()}`;
        const notes = data.notes ? Validators.sanitizeString(data.notes) : null;
        await sequelize.query(
          "INSERT INTO attendance (id, userId, date, checkInTime, status, location, checkInLocation, checkInDistance, checkInOfficeName, notes) VALUES (?, ?, ?, ?, 'Present', ?, ?, ?, ?, ?)",
          {
            replacements: [
              attendanceId,
              userId,
              today,
              now,
              location,
              locationInfo.location || null,
              locationInfo.distance || null,
              locationInfo.officeName || null,
              notes,
            ],
            type: QueryTypes.INSERT,
          }
        );
      }

      const records = await sequelize.query("SELECT * FROM attendance WHERE id = ?", {
        replacements: [attendanceId],
        type: QueryTypes.SELECT,
      });
      const record = records[0];
      if (record) {
        record.workingHours = record.workingHours ? Number(record.workingHours) : 0;
        record.breakDuration = record.breakDuration ? Number(record.breakDuration) : 0;
      }

      return res.status(201).json({ success: true, attendance: record });
    }

    // check-out
    const existing = await sequelize.query(
      "SELECT id, checkInTime, checkOutTime FROM attendance WHERE userId = ? AND date = ?",
      { replacements: [userId, today], type: QueryTypes.SELECT }
    );

    if (!existing[0]?.checkInTime) return badRequest(res, "Please check in first");
    if (existing[0]?.checkOutTime) return badRequest(res, "Already checked out today");

    if (!data.location) return badRequest(res, "Location is required for check-out");
    const location = Validators.sanitizeString(data.location);
    const locationInfo = computeOfficeDistance(location);
    if (!locationInfo.withinRange) {
      return res.status(400).json({
        error: "Location out of range",
        message: `You are ${Math.round(locationInfo.minDistance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
        distance: Math.round(locationInfo.minDistance),
      });
    }

    const checkInTime = new Date(existing[0].checkInTime);
    const diffMs = now - checkInTime;
    let workingHours = diffMs / (1000 * 60 * 60);
    const breakDuration = data.breakDuration ? Number(data.breakDuration) : 0;
    if (breakDuration > 0) workingHours -= breakDuration / 60;
    workingHours = Math.max(0, workingHours);

    await sequelize.query(
      "UPDATE attendance SET checkOutTime = ?, workingHours = ?, breakDuration = ?, location = ?, checkOutLocation = ?, checkOutDistance = ?, checkOutOfficeName = ?, updatedAt = ? WHERE id = ?",
      {
        replacements: [
          now,
          workingHours,
          breakDuration,
          location,
          locationInfo.location || null,
          locationInfo.distance || null,
          locationInfo.officeName || null,
          now,
          existing[0].id,
        ],
        type: QueryTypes.UPDATE,
      }
    );

    const records = await sequelize.query("SELECT * FROM attendance WHERE id = ?", {
      replacements: [existing[0].id],
      type: QueryTypes.SELECT,
    });
    const record = records[0];
    if (record) {
      record.workingHours = record.workingHours ? Number(record.workingHours) : 0;
      record.breakDuration = record.breakDuration ? Number(record.breakDuration) : 0;
    }

    return ok(res, { success: true, attendance: record });
  } catch (err) {
    return serverError(res, "Failed to update attendance");
  }
}

export async function updateAttendance(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  if (!data.id) return badRequest(res, "Attendance ID is required");

  const existingRecords = await sequelize.query("SELECT userId FROM attendance WHERE id = ?", {
    replacements: [data.id],
    type: QueryTypes.SELECT,
  });
  if (!existingRecords[0]) return notFound(res, "Attendance record not found");

  if (!['Admin','Manager'].includes(currentUser.role) && existingRecords[0].userId !== currentUser.id) {
    return forbidden(res, "You do not have permission to edit this attendance");
  }

  const updateFields = [];
  const updateValues = [];

  if (data.checkInTime) {
    updateFields.push("checkInTime = ?");
    updateValues.push(data.checkInTime);
  }
  if (data.checkOutTime) {
    updateFields.push("checkOutTime = ?");
    updateValues.push(data.checkOutTime);
  }
  if (data.status) {
    const allowed = ["Present", "Absent", "Late", "Half-day", "On Leave"];
    if (allowed.includes(data.status)) {
      updateFields.push("status = ?");
      updateValues.push(data.status);
    }
  }
  if (data.workingHours !== undefined) {
    updateFields.push("workingHours = ?");
    updateValues.push(Number(data.workingHours));
  }
  if (data.breakDuration !== undefined) {
    updateFields.push("breakDuration = ?");
    updateValues.push(Number(data.breakDuration));
  }
  if (data.location !== undefined) {
    updateFields.push("location = ?");
    updateValues.push(Validators.sanitizeString(data.location));
  }
  if (data.notes !== undefined) {
    updateFields.push("notes = ?");
    updateValues.push(Validators.sanitizeString(data.notes));
  }

  if (!updateFields.length) return badRequest(res, "No fields to update");

  updateFields.push("updatedAt = ?");
  updateValues.push(new Date());
  updateValues.push(data.id);

  await sequelize.query(`UPDATE attendance SET ${updateFields.join(", ")} WHERE id = ?`, {
    replacements: updateValues,
    type: QueryTypes.UPDATE,
  });

  const updated = await sequelize.query("SELECT * FROM attendance WHERE id = ?", {
    replacements: [data.id],
    type: QueryTypes.SELECT,
  });
  const record = updated[0];
  if (record) {
    record.workingHours = record.workingHours ? Number(record.workingHours) : 0;
    record.breakDuration = record.breakDuration ? Number(record.breakDuration) : 0;
  }

  return ok(res, { success: true, attendance: record });
}

export async function getAttendanceStats(req, res) {
  const currentUser = req.user;
  const userId = req.query.userId || currentUser.id;
  const startDate = req.query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const endDate = req.query.endDate || new Date().toISOString().slice(0, 10);

  if (!['Admin','Manager'].includes(currentUser.role) && userId !== currentUser.id) {
    return forbidden(res, "You do not have permission to view this statistics");
  }

  try {
    const stats = await sequelize.query(
      `SELECT 
        COUNT(*) as totalDays,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as presentDays,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absentDays,
        SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END) as lateDays,
        SUM(CASE WHEN status = 'Half-day' THEN 1 ELSE 0 END) as halfDays,
        SUM(CASE WHEN status = 'On Leave' THEN 1 ELSE 0 END) as leaveDays,
        AVG(workingHours) as avgWorkingHours,
        SUM(workingHours) as totalWorkingHours
      FROM attendance WHERE userId = ? AND date BETWEEN ? AND ?`,
      { replacements: [userId, startDate, endDate], type: QueryTypes.SELECT }
    );

    const row = stats[0] || {};
    const normalized = {
      totalDays: Number(row.totalDays || 0),
      presentDays: Number(row.presentDays || 0),
      absentDays: Number(row.absentDays || 0),
      lateDays: Number(row.lateDays || 0),
      halfDays: Number(row.halfDays || 0),
      leaveDays: Number(row.leaveDays || 0),
      avgWorkingHours: row.avgWorkingHours ? Number(Number(row.avgWorkingHours).toFixed(2)) : 0,
      totalWorkingHours: row.totalWorkingHours ? Number(Number(row.totalWorkingHours).toFixed(2)) : 0,
    };

    return ok(res, normalized);
  } catch (err) {
    return serverError(res, "Failed to load attendance stats");
  }
}
