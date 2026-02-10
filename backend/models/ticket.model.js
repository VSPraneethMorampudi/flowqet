import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Ticket = sequelize.define(
  "Ticket",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    projectId: { type: DataTypes.STRING(50), allowNull: false },
    key: { type: DataTypes.STRING(50), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM("Backlog", "In Progress", "In Review", "Blocked", "Done"),
      defaultValue: "Backlog",
    },
    priority: {
      type: DataTypes.ENUM("Low", "Medium", "High", "Critical"),
      defaultValue: "Medium",
    },
    type: {
      type: DataTypes.ENUM("Task", "Bug", "Story"),
      defaultValue: "Task",
    },
    assigneeId: { type: DataTypes.STRING(50), allowNull: true },
    reporterId: { type: DataTypes.STRING(50), allowNull: false },
    tags: { type: DataTypes.JSON, allowNull: true },
    estimate: { type: DataTypes.INTEGER, allowNull: true },
    dueDate: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "tickets",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  }
);

export default Ticket;
