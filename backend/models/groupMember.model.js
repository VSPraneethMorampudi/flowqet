import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const GroupMember = sequelize.define(
  "GroupMember",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    groupId: { type: DataTypes.STRING(50), allowNull: false },
    userId: { type: DataTypes.STRING(50), allowNull: false },
    role: { type: DataTypes.ENUM("admin", "member"), defaultValue: "member" },
    joinedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "group_members",
    timestamps: false,
  }
);

export default GroupMember;
