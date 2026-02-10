import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    pin: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    role: {
      type: DataTypes.ENUM("Admin", "Auditor", "Manager", "TeamLead", "Member"),
      allowNull: false,
    },
    designation: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    phoneNumber: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    avatarUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    teamId: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    reportsTo: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    emailNotificationsEnabled: {
      type: DataTypes.TINYINT,
      allowNull: true,
      defaultValue: 1,
    },
    status: {
      type: DataTypes.ENUM("active", "pending", "suspended", "deactivated"),
      allowNull: true,
      defaultValue: "active",
    },
    deletedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "users",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  }
);

export default User;
