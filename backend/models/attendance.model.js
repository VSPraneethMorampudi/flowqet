import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Attendance = sequelize.define(
  "Attendance",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    userId: { type: DataTypes.STRING(50), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    checkInTime: { type: DataTypes.DATE, allowNull: true },
    checkOutTime: { type: DataTypes.DATE, allowNull: true },
    status: {
      type: DataTypes.ENUM("Present", "Absent", "Late", "Half-day", "On Leave"),
      defaultValue: "Present",
    },
    workingHours: { type: DataTypes.DECIMAL(4, 2), defaultValue: 0 },
    breakDuration: { type: DataTypes.INTEGER, defaultValue: 0 },
    location: { type: DataTypes.STRING(255), allowNull: true },
    checkInLocation: { type: DataTypes.STRING(255), allowNull: true },
    checkOutLocation: { type: DataTypes.STRING(255), allowNull: true },
    checkInDistance: { type: DataTypes.DECIMAL(8, 2), allowNull: true },
    checkOutDistance: { type: DataTypes.DECIMAL(8, 2), allowNull: true },
    checkInOfficeName: { type: DataTypes.STRING(255), allowNull: true },
    checkOutOfficeName: { type: DataTypes.STRING(255), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "attendance",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  }
);

export default Attendance;
