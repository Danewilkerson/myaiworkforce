import path from "node:path";
import { defineConfig } from "drizzle-kit";

// Keep in sync with src/config.ts (drizzle-kit's loader can't import from src).
const databasePath =
  process.env.DATABASE_PATH ?? path.resolve(__dirname, "../data/workforce.db");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: databasePath,
  },
});
