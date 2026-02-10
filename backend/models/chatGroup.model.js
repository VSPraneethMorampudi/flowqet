import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const ChatGroup = sequelize.define(
  "ChatGroup",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    createdBy: { type: DataTypes.STRING(50), allowNull: false },
    avatarUrl: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "chat_groups",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  }
);

export default ChatGroup;
