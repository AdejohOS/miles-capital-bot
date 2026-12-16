import "dotenv/config";

import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./db.js";
import { logger } from "../utils/logger.js";

async function runMigrations() {
  try {
    logger.info("Running Miles Capital database migrations...");

    await migrate(db, {
      migrationsFolder: "./src/database/migrations",
    });

    logger.info("Miles Capital database migrated successfully.");
  } catch (error) {
    logger.error(error, "Database migration failed.");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runMigrations();
