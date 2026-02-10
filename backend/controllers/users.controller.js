import bcrypt from "bcryptjs";
import crypto from "crypto";
import { QueryTypes } from "sequelize";
import path from "path";
import fs from "fs";
import sequelize from "../config/db.js";
import { Validators } from "../utils/validators.js";
import { badRequest, ok, serverError, unauthorized, forbidden, notFound } from "../utils/response.js";
import { generateToken } from "../middleware/auth.js";
import { sendAdminNotification, sendApprovalNotification, sendSignupNotification } from "../utils/email.js";

const uploadDir = path.join(process.cwd(), "uploads", "avatars");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function secureFilename(userId, originalName) {
  const ext = String(originalName).split(".").pop()?.toLowerCase() || "jpg";
  const allowed = ["jpg", "jpeg", "png", "gif", "webp"];
  const safeExt = allowed.includes(ext) ? ext : "jpg";
  const stamp = Date.now();
  const random = crypto.randomBytes(8).toString("hex");
  return `${userId}_${stamp}_${random}.${safeExt}`;
}

export async function getUsers(req, res) {
  const currentUser = req.user;
  try {
    if (["Admin", "Manager"].includes(currentUser.role)) {
      let users = await sequelize.query(
        "SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, COALESCE(emailNotificationsEnabled, 1) as emailNotificationsEnabled, status, createdAt, updatedAt FROM users ORDER BY createdAt DESC",
        { type: QueryTypes.SELECT }
      );
      users = users.map((u) => ({
        ...u,
        emailNotificationsEnabled: Boolean(u.emailNotificationsEnabled ?? 1),
      }));
      return ok(res, users);
    }

    let users = await sequelize.query(
      "SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, COALESCE(emailNotificationsEnabled, 1) as emailNotificationsEnabled, status, createdAt, updatedAt FROM users WHERE id = ? OR role IN ('Admin','Manager') ORDER BY createdAt DESC",
      { replacements: [currentUser.id], type: QueryTypes.SELECT }
    );
    users = users.map((u) => ({
      ...u,
      emailNotificationsEnabled: Boolean(u.emailNotificationsEnabled ?? 1),
    }));
    return ok(res, users);
  } catch (err) {
    return serverError(res, "Failed to load users");
  }
}

export async function approveUser(req, res) {
  const { userId } = req.body || {};
  if (!userId || !Validators.validateId(userId)) {
    return badRequest(res, "Invalid user ID");
  }

  try {
    await sequelize.query("UPDATE users SET status = 'active' WHERE id = ?", {
      replacements: [userId],
      type: QueryTypes.UPDATE,
    });

    const users = await sequelize.query("SELECT email, name FROM users WHERE id = ?", {
      replacements: [userId],
      type: QueryTypes.SELECT,
    });
    if (users[0]) {
      await sendApprovalNotification(users[0].email, users[0].name);
    }

    return ok(res, { success: true });
  } catch (err) {
    return serverError(res, "Failed to approve user");
  }
}

export async function uploadAvatar(req, res) {
  const currentUser = req.user;
  if (!req.file) return badRequest(res, "No file uploaded or upload error");

  try {
    ensureDir(uploadDir);

    const filename = secureFilename(currentUser.id, req.file.originalname);
    const targetPath = path.join(uploadDir, filename);

    fs.renameSync(req.file.path, targetPath);

    const baseUrl = process.env.AVATAR_BASE_URL || "https://flowqet.crafttori.com/uploads/avatars/";
    const imageUrl = `${baseUrl}${filename}`;

    await sequelize.query("UPDATE users SET avatarUrl = ? WHERE id = ?", {
      replacements: [imageUrl, currentUser.id],
      type: QueryTypes.UPDATE,
    });

    return ok(res, { success: true, url: imageUrl, avatarUrl: imageUrl });
  } catch (err) {
    return serverError(res, "Failed to save uploaded file");
  }
}

export async function signup(req, res) {
  const data = req.body || {};
  const required = Validators.validateRequired(data, ["name", "email", "password"]);
  if (required.length) {
    return badRequest(res, `Missing required fields: ${required.join(", ")}`);
  }

  if (!Validators.validateEmail(data.email)) {
    return badRequest(res, "Invalid email format");
  }

  if (!Validators.validatePassword(data.password)) {
    return badRequest(res, "Password must be at least 8 characters with letters and numbers");
  }

  try {
    const existing = await sequelize.query("SELECT id FROM users WHERE email = ?", {
      replacements: [String(data.email).toLowerCase().trim()],
      type: QueryTypes.SELECT,
    });
    if (existing.length) {
      return res.status(409).json({ success: false, error: "Email already registered" });
    }

    const name = Validators.sanitizeString(data.name);
    const email = String(data.email).toLowerCase().trim();
    const role = Validators.validateRole(data.role) ? data.role : "Member";
    const status = data.status || "pending";

    const hashedPassword = await bcrypt.hash(data.password, 10);

    let hashedPin = null;
    if (data.pin) {
      if (!/^\d{6}$/.test(String(data.pin))) {
        return badRequest(res, "PIN must be exactly 6 digits");
      }
      hashedPin = await bcrypt.hash(String(data.pin), 10);
    }

    if (data.phoneNumber && !Validators.validatePhoneNumber(data.phoneNumber)) {
      return badRequest(res, "Invalid phone number format");
    }

    const userId = data.id || `u${Date.now()}`;

    await sequelize.query(
      "INSERT INTO users (id, name, email, password, pin, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      {
        replacements: [
          userId,
          name,
          email,
          hashedPassword,
          hashedPin,
          role,
          data.designation ? Validators.sanitizeString(data.designation) : null,
          data.phoneNumber ? Validators.sanitizeString(data.phoneNumber) : null,
          data.avatarUrl ? Validators.sanitizeString(data.avatarUrl) : null,
          data.teamId || null,
          data.reportsTo || null,
          status,
        ],
        type: QueryTypes.INSERT,
      }
    );

    await sendSignupNotification(email, name);

    const admins = await sequelize.query(
      "SELECT email, name FROM users WHERE role = 'Admin' AND status = 'active'",
      { type: QueryTypes.SELECT }
    );
    for (const admin of admins) {
      await sendAdminNotification(admin.email, admin.name, email, name);
    }

    return res.status(201).json({ success: true, id: userId });
  } catch (err) {
    return serverError(res, "Failed to create user");
  }
}

export async function updateUser(req, res) {
  const currentUser = req.user;
  const data = req.body || {};
  if (!data.id) return badRequest(res, "User ID is required");

  if (currentUser.role !== "Admin" && currentUser.id !== data.id) {
    return forbidden(res, "You can only edit your own profile");
  }

  if (data.email && !Validators.validateEmail(data.email)) {
    return badRequest(res, "Invalid email format");
  }

  if (data.role && !Validators.validateRole(data.role)) {
    return badRequest(res, "Invalid role");
  }

  if (data.status && !Validators.validateStatus(data.status)) {
    return badRequest(res, "Invalid status");
  }

  try {
    const users = await sequelize.query("SELECT status, email, name FROM users WHERE id = ?", {
      replacements: [data.id],
      type: QueryTypes.SELECT,
    });
    const oldUser = users[0];
    if (!oldUser) return notFound(res, "User not found");

    if (data.role && currentUser.role !== "Admin") {
      delete data.role;
    }

    const updateFields = ["name = ?", "email = ?", "status = ?"];
    const updateValues = [
      data.name ? Validators.sanitizeString(data.name) : oldUser.name,
      data.email ? String(data.email).toLowerCase().trim() : oldUser.email,
      data.status || oldUser.status,
    ];

    if (data.role) {
      updateFields.push("role = ?");
      updateValues.push(data.role);
    }
    if (data.designation !== undefined) {
      updateFields.push("designation = ?");
      updateValues.push(Validators.sanitizeString(data.designation));
    }
    if (data.phoneNumber !== undefined) {
      if (!Validators.validatePhoneNumber(data.phoneNumber)) {
        return badRequest(res, "Invalid phone number format");
      }
      updateFields.push("phoneNumber = ?");
      updateValues.push(Validators.sanitizeString(data.phoneNumber));
    }
    if (data.avatarUrl !== undefined) {
      updateFields.push("avatarUrl = ?");
      updateValues.push(Validators.sanitizeString(data.avatarUrl));
    }
    if (data.teamId !== undefined) {
      updateFields.push("teamId = ?");
      updateValues.push(data.teamId || null);
    }
    if (Object.prototype.hasOwnProperty.call(data, "reportsTo")) {
      updateFields.push("reportsTo = ?");
      updateValues.push(data.reportsTo || null);
    }
    if (Object.prototype.hasOwnProperty.call(data, "emailNotificationsEnabled")) {
      updateFields.push("emailNotificationsEnabled = ?");
      updateValues.push(data.emailNotificationsEnabled ? 1 : 0);
    }

    updateValues.push(data.id);

    await sequelize.query(`UPDATE users SET ${updateFields.join(", ")} WHERE id = ?`, {
      replacements: updateValues,
      type: QueryTypes.UPDATE,
    });

    // Send approval notification if status changed from pending to active
    if (oldUser.status === "pending" && data.status === "active") {
      await sendApprovalNotification(oldUser.email, oldUser.name);
    }

    return ok(res, { success: true, message: "User updated successfully" });
  } catch (err) {
    return serverError(res, "Failed to update user");
  }
}

export async function deleteUser(req, res) {
  const currentUser = req.user;
  const id = req.params.id;
  if (!id || !Validators.validateId(id)) return badRequest(res, "Invalid user ID");
  if (currentUser.id === id) return badRequest(res, "Cannot delete your own account");

  const { action = "deactivate" } = req.body || {};

  try {
    if (action === "delete") {
      await sequelize.query("DELETE FROM users WHERE id = ?", {
        replacements: [id],
        type: QueryTypes.DELETE,
      });
      return ok(res, { success: true, message: "User deleted successfully" });
    }

    await sequelize.query("UPDATE users SET status = 'deactivated' WHERE id = ?", {
      replacements: [id],
      type: QueryTypes.UPDATE,
    });
    return ok(res, { success: true, message: "User deactivated successfully" });
  } catch (err) {
    return serverError(res, "Failed to delete user");
  }
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) return badRequest(res, "Email and password are required");
  if (!Validators.validateEmail(email)) return badRequest(res, "Invalid email format");

  try {
    const users = await sequelize.query(
      "SELECT id, name, email, password, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt, reportsTo FROM users WHERE email = ?",
      { replacements: [String(email).toLowerCase().trim()], type: QueryTypes.SELECT }
    );
    const user = users[0];
    if (!user) return unauthorized(res, "Invalid credentials");

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return unauthorized(res, "Invalid credentials");

    if (user.status === "pending") return forbidden(res, "Account pending approval");
    if (user.status === "suspended") return forbidden(res, "Account suspended");

    const token = generateToken(user.id, user.role, user.email);
    delete user.password;
    delete user.pin;

    return ok(res, { success: true, user, token });
  } catch (err) {
    return serverError(res, "An error occurred during login. Please try again.");
  }
}

export async function loginWithPin(req, res) {
  const { email, pin } = req.body || {};
  if (!email || !pin) return badRequest(res, "Email and PIN are required");
  if (!Validators.validateEmail(email)) return badRequest(res, "Invalid email format");
  if (!/^\d{6}$/.test(String(pin))) return badRequest(res, "PIN must be exactly 6 digits");

  try {
    const users = await sequelize.query(
      "SELECT id, name, email, pin, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt FROM users WHERE email = ?",
      { replacements: [String(email).toLowerCase().trim()], type: QueryTypes.SELECT }
    );
    const user = users[0];
    if (!user) return unauthorized(res, "Invalid credentials");

    if (!user.pin) return unauthorized(res, "PIN not set for this account. Please use password login.");

    const valid = await bcrypt.compare(String(pin), user.pin);
    if (!valid) return unauthorized(res, "Invalid PIN");

    if (user.status === "pending") return forbidden(res, "Account pending approval");
    if (user.status === "suspended") return forbidden(res, "Account suspended");

    delete user.pin;
    delete user.password;

    const token = generateToken(user.id, user.role, user.email);
    return ok(res, { success: true, user, token });
  } catch (err) {
    return serverError(res, "An error occurred during login. Please try again.");
  }
}

export async function verifyToken(req, res) {
  const currentUser = req.user;
  if (!currentUser) return unauthorized(res, "Token not found or invalid");

  const safeUser = {
    id: currentUser.id ?? null,
    name: currentUser.name ?? null,
    email: currentUser.email ?? null,
    role: currentUser.role ?? null,
    status: currentUser.status ?? null,
    designation: currentUser.designation ?? null,
    avatarUrl: currentUser.avatarUrl ?? null,
    teamId: currentUser.teamId ?? null,
  };

  return ok(res, { success: true, user: safeUser });
}

export async function checkEmail(req, res) {
  const { email } = req.body || {};
  if (!email) return badRequest(res, "Email is required");
  if (!Validators.validateEmail(email)) return badRequest(res, "Invalid email format");

  const users = await sequelize.query("SELECT id, email, status FROM users WHERE email = ?", {
    replacements: [String(email).toLowerCase().trim()],
    type: QueryTypes.SELECT,
  });

  if (!users[0]) return res.status(404).json({ success: false, error: "No account found with this email address" });
  if (users[0].status === "pending") return forbidden(res, "Your account is pending approval. Please contact an administrator.");
  if (users[0].status === "suspended") return forbidden(res, "Your account has been suspended. Please contact an administrator.");

  return ok(res, { success: true, message: "Email found" });
}

export async function resetPassword(req, res) {
  const { email, newPassword } = req.body || {};
  if (!email || !newPassword) return badRequest(res, "Email and new password are required");
  const normalized = String(email).toLowerCase().trim();
  if (!Validators.validateEmail(normalized)) return badRequest(res, "Invalid email format");
  if (!Validators.validatePassword(newPassword)) {
    return badRequest(res, "Password must be at least 8 characters with letters and numbers");
  }

  const users = await sequelize.query("SELECT id, email, status FROM users WHERE LOWER(TRIM(email)) = ?", {
    replacements: [normalized],
    type: QueryTypes.SELECT,
  });

  const user = users[0];
  if (!user) return res.status(404).json({ success: false, error: "No account found with this email address" });
  if (user.status === "pending") return forbidden(res, "Your account is pending approval. Please contact an administrator.");
  if (user.status === "suspended") return forbidden(res, "Your account has been suspended. Please contact an administrator.");

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await sequelize.query("UPDATE users SET password = ? WHERE email = ?", {
    replacements: [hashedPassword, normalized],
    type: QueryTypes.UPDATE,
  });

  return ok(res, { success: true, message: "Password reset successfully" });
}

export async function setPin(req, res) {
  const currentUser = req.user;
  const { pin } = req.body || {};
  if (!pin) return badRequest(res, "PIN is required");
  if (!/^\d{6}$/.test(String(pin))) return badRequest(res, "PIN must be exactly 6 digits");

  const hashedPin = await bcrypt.hash(String(pin), 10);
  await sequelize.query("UPDATE users SET pin = ? WHERE id = ?", {
    replacements: [hashedPin, currentUser.id],
    type: QueryTypes.UPDATE,
  });

  return ok(res, { success: true, message: "PIN set successfully" });
}

export async function verifyPin(req, res) {
  const currentUser = req.user;
  const { pin } = req.body || {};
  if (!pin) return badRequest(res, "PIN is required");

  const users = await sequelize.query("SELECT pin FROM users WHERE id = ?", {
    replacements: [currentUser.id],
    type: QueryTypes.SELECT,
  });
  if (!users[0]?.pin) return res.status(404).json({ success: false, error: "PIN not set" });

  const valid = await bcrypt.compare(String(pin), users[0].pin);
  if (!valid) return unauthorized(res, "Incorrect PIN");

  return ok(res, { success: true, message: "PIN verified" });
}

export async function sendPasswordOtp(req, res) {
  const currentUser = req.user;
  const users = await sequelize.query("SELECT email, name FROM users WHERE id = ?", {
    replacements: [currentUser.id],
    type: QueryTypes.SELECT,
  });
  const user = users[0];
  if (!user?.email) return notFound(res, "User email not found");

  const otp = String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
  const otpId = `otp_${Date.now()}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await sequelize.query("DELETE FROM otp_codes WHERE userId = ? AND purpose = 'password_change'", {
    replacements: [currentUser.id],
    type: QueryTypes.DELETE,
  });

  await sequelize.query(
    "INSERT INTO otp_codes (id, userId, email, otp, purpose, expiresAt) VALUES (?, ?, ?, ?, 'password_change', ?)",
    {
      replacements: [otpId, currentUser.id, user.email, otp, expiresAt],
      type: QueryTypes.INSERT,
    }
  );

  const { sendOtpEmail } = await import("../utils/email.js");
  await sendOtpEmail(user.email, user.name, otp);

  return ok(res, { success: true, message: "OTP sent to your email address" });
}

export async function verifyPasswordOtp(req, res) {
  const currentUser = req.user;
  const { otp } = req.body || {};
  if (!otp) return badRequest(res, "OTP is required");

  const records = await sequelize.query(
    "SELECT id, verified, expiresAt FROM otp_codes WHERE userId = ? AND otp = ? AND purpose = 'password_change' AND verified = 0 ORDER BY createdAt DESC LIMIT 1",
    { replacements: [currentUser.id, otp], type: QueryTypes.SELECT }
  );
  const record = records[0];
  if (!record) return unauthorized(res, "Invalid OTP");

  if (new Date(record.expiresAt) < new Date()) {
    return unauthorized(res, "OTP has expired. Please request a new one.");
  }

  await sequelize.query("UPDATE otp_codes SET verified = 1 WHERE id = ?", {
    replacements: [record.id],
    type: QueryTypes.UPDATE,
  });

  return ok(res, { success: true, message: "OTP verified successfully" });
}

export async function changePassword(req, res) {
  const currentUser = req.user;
  const { otp, newPassword } = req.body || {};
  if (!otp || !newPassword) return badRequest(res, "OTP and new password are required");
  if (!Validators.validatePassword(newPassword)) {
    return badRequest(res, "Password must be at least 8 characters with letters and numbers");
  }

  const records = await sequelize.query(
    "SELECT id FROM otp_codes WHERE userId = ? AND otp = ? AND purpose = 'password_change' AND verified = 1 AND expiresAt > NOW() ORDER BY createdAt DESC LIMIT 1",
    { replacements: [currentUser.id, otp], type: QueryTypes.SELECT }
  );
  const record = records[0];
  if (!record) return unauthorized(res, "Invalid or expired OTP. Please request a new one.");

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await sequelize.query("UPDATE users SET password = ? WHERE id = ?", {
    replacements: [hashedPassword, currentUser.id],
    type: QueryTypes.UPDATE,
  });

  await sequelize.query("DELETE FROM otp_codes WHERE id = ?", {
    replacements: [record.id],
    type: QueryTypes.DELETE,
  });

  return ok(res, { success: true, message: "Password changed successfully" });
}
