import { Sequelize } from "sequelize";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";

// Load env from database/.env first, then root .env
const dbEnvPath = path.join(process.cwd(), "database", ".env");
if (fs.existsSync(dbEnvPath)) {
  dotenv.config({ path: dbEnvPath });
} else {
  dotenv.config();
}

const DB_HOST = process.env.DB_HOST || "127.0.0.1";
const DB_NAME = process.env.DB_NAME || "u357824300_Flowqet_DB";
const DB_USER = process.env.DB_USER || "u357824300_Praneeth";
const DB_PASS = process.env.DB_PASS || "Valmiki890*";
const DB_CHARSET = process.env.DB_CHARSET || "utf8mb4";

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASS, {
  host: DB_HOST === "localhost" ? "127.0.0.1" : DB_HOST,
  dialect: "mysql",
  logging: false,
  dialectOptions: {
    charset: DB_CHARSET,
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
  define: {
    freezeTableName: true,
    timestamps: false,
  },
});

export default sequelize;
