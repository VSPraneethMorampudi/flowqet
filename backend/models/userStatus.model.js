import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const UserStatus = sequelize.define(
  "UserStatus",
  {
    userId: { type: DataTypes.STRING(50), primaryKey: true },
    status: {
      type: DataTypes.ENUM("online", "offline", "away", "out_of_office"),
      defaultValue: "offline",
    },
    lastSeen: { type: DataTypes.DATE, allowNull: true },
    statusMessage: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    tableName: "user_status",
    timestamps: false,
  }
);

export default UserStatus;
