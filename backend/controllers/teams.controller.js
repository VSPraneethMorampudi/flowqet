import { QueryTypes } from "sequelize";
import sequelize from "../config/db.js";
import { ok, serverError } from "../utils/response.js";

export async function getTeams(req, res) {
  try {
    const teams = await sequelize.query(
      "SELECT t.*, GROUP_CONCAT(tm.userId) as memberIds FROM teams t LEFT JOIN team_members tm ON t.id = tm.teamId GROUP BY t.id",
      { type: QueryTypes.SELECT }
    );

    const normalized = teams.map((team) => ({
      ...team,
      memberIds: team.memberIds ? String(team.memberIds).split(",") : [],
    }));

    return ok(res, normalized);
  } catch (err) {
    return serverError(res, "Failed to load teams");
  }
}
