import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const WorkflowSetting = sequelize.define(
  "WorkflowSetting",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    statuses: { type: DataTypes.JSON, allowNull: false },
    priorities: { type: DataTypes.JSON, allowNull: false },
    types: { type: DataTypes.JSON, allowNull: false },
  },
  {
    tableName: "workflow_settings",
    timestamps: true,
    createdAt: false,
    updatedAt: "updatedAt",
  }
);

export default WorkflowSetting;
