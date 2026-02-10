import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Message = sequelize.define(
  "Message",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    senderId: { type: DataTypes.STRING(50), allowNull: false },
    recipientId: { type: DataTypes.STRING(50), allowNull: true },
    groupId: { type: DataTypes.STRING(50), allowNull: true },
    content: { type: DataTypes.TEXT, allowNull: true },
    isRead: { type: DataTypes.TINYINT, defaultValue: 0 },
    messageType: { type: DataTypes.ENUM("text", "emoji", "gif", "file"), defaultValue: "text" },
  },
  {
    tableName: "messages",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  }
);

export default Message;
