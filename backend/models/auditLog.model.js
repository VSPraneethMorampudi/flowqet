import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    actionType: {
      type: DataTypes.ENUM(
        "user_created",
        "user_updated",
        "user_deleted",
        "user_deactivated",
        "user_reactivated",
        "user_suspended",
        "user_approved"
      ),
      allowNull: false,
    },
    entityType: {
      type: DataTypes.ENUM("user", "project", "ticket", "team", "system"),
      defaultValue: "user",
    },
    entityId: { type: DataTypes.STRING(50), allowNull: false },
    performedBy: { type: DataTypes.STRING(50), allowNull: false },
    performedByName: { type: DataTypes.STRING(255), allowNull: true },
    targetUserId: { type: DataTypes.STRING(50), allowNull: true },
    targetUserName: { type: DataTypes.STRING(255), allowNull: true },
    targetUserEmail: { type: DataTypes.STRING(255), allowNull: true },
    changes: { type: DataTypes.JSON, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: true },
    ipAddress: { type: DataTypes.STRING(45), allowNull: true },
    userAgent: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "audit_log",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: false,
  }
);

export default AuditLog;
