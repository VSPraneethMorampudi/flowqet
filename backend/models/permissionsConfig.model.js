import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const PermissionsConfig = sequelize.define(
  "PermissionsConfig",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    role: {
      type: DataTypes.ENUM("Admin", "Auditor", "Manager", "TeamLead", "Member"),
      allowNull: false,
      unique: true,
    },
    config: { type: DataTypes.JSON, allowNull: false },
  },
  {
    tableName: "permissions_config",
    timestamps: true,
    createdAt: false,
    updatedAt: "updatedAt",
  }
);

export default PermissionsConfig;
