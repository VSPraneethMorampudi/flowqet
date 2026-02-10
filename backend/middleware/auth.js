import jwt from "jsonwebtoken";
import sequelize from "../config/db.js";
import { QueryTypes } from "sequelize";
import { unauthorized, forbidden } from "../utils/response.js";

const JWT_SECRET = process.env.JWT_SECRET || `flowqet-secret-key-change-in-production-${new Date().getFullYear()}`;

export function generateToken(userId, role, email) {
  const payload = { userId, role, email };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "24h" });
}

export async function getCurrentUser(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader) return null;
  const match = String(authHeader).match(/Bearer\s+(.*)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded?.userId) return null;
    const users = await sequelize.query(
      "SELECT id, name, email, role, status, designation, avatarUrl, teamId FROM users WHERE id = ?",
      { replacements: [decoded.userId], type: QueryTypes.SELECT }
    );
    const user = users[0];
    if (!user || user.status !== "active") return null;
    return user;
  } catch (err) {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const user = await getCurrentUser(req);
  if (!user) return unauthorized(res, "Authentication required");
  req.user = user;
  return next();
}

export function requireRole(roles) {
  return async (req, res, next) => {
    const user = await getCurrentUser(req);
    if (!user) return unauthorized(res, "Authentication required");
    if (!roles.includes(user.role)) return forbidden(res, "Insufficient permissions");
    req.user = user;
    return next();
  };
}
