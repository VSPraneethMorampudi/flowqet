import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const TeamMember = sequelize.define(
  "TeamMember",
  {
    teamId: { type: DataTypes.STRING(50), primaryKey: true },
    userId: { type: DataTypes.STRING(50), primaryKey: true },
  },
  {
    tableName: "team_members",
    timestamps: false,
  }
);

export default TeamMember;
