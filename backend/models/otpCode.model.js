import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const OtpCode = sequelize.define(
  "OtpCode",
  {
    id: { type: DataTypes.STRING(50), primaryKey: true },
    userId: { type: DataTypes.STRING(50), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false },
    otp: { type: DataTypes.STRING(6), allowNull: false },
    purpose: {
      type: DataTypes.ENUM("password_change", "email_verification", "account_recovery"),
      defaultValue: "password_change",
    },
    verified: { type: DataTypes.TINYINT, defaultValue: 0 },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  {
    tableName: "otp_codes",
    timestamps: true,
    createdAt: "createdAt",
    updatedAt: false,
  }
);

export default OtpCode;
