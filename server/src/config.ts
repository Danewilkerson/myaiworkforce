import path from "node:path";
import { fileURLToPath } from "node:url";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** Repo-root /data directory keeps the SQLite file out of the source tree. */
const dataDir = path.resolve(dirname, "../../data");

export const config = {
  port: Number(process.env.PORT ?? 3001),
  env: process.env.NODE_ENV ?? "development",
  dataDir,
  databasePath: process.env.DATABASE_PATH ?? path.join(dataDir, "workforce.db"),
} as const;

export const isDev = config.env !== "production";
