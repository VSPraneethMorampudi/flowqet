import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const MessageAttachment = sequelize.define(
  "MessageAttachment",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    messageId: { type: DataTypes.STRING(50), allowNull: false },
    fileName: { type: DataTypes.STRING(255), allowNull: false },
    filePath: { type: DataTypes.STRING(500), allowNull: false },
    fileSize: { type: DataTypes.INTEGER, allowNull: false },
    mimeType: { type: DataTypes.STRING(100), allowNull: true },
  },
  {
    tableName: "message_attachments",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: false,
  }
);

export default MessageAttachment;
