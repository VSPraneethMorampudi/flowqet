import app from "./app.js";
import sequelize from "./config/db.js";

const PORT = process.env.API_PORT || 4000;

async function start() {
  try {
    await sequelize.authenticate();
    console.log("Database connection established");

    app.listen(PORT, () => {
      console.log(`API server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to connect to database:", err);
    process.exit(1);
  }
}

start();
