import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { config } from "../config.js";
import { logger } from "../lib/logger.js";
import * as schema from "./schema.js";

// Safety net: tests must never touch the real database. The test setup file
// points DATABASE_PATH at :memory: before this module loads.
if (process.env.VITEST && config.databasePath !== ":memory:") {
  throw new Error(
    "Refusing to open a real database inside tests — is the vitest setup file configured?",
  );
}

fs.mkdirSync(config.dataDir, { recursive: true });

const sqlite = new Database(config.databasePath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

/** Apply any pending migrations on startup (local-first, zero-setup). */
export function runMigrations(): void {
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const migrationsFolder = path.resolve(dirname, "../../drizzle");
  migrate(db, { migrationsFolder });
  logger.info({ database: config.databasePath }, "Database ready");
}
