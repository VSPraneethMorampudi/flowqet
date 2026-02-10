import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Comment = sequelize.define(
  "Comment",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    ticketId: { type: DataTypes.STRING(50), allowNull: false },
    userId: { type: DataTypes.STRING(50), allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
  },
  {
    tableName: "comments",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: false,
  }
);

export default Comment;
