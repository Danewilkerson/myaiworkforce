import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Force full isolation BEFORE the config/db modules load: an in-memory
// database and a throwaway data dir (for the encryption key). The dynamic
// import below is what makes the ordering reliable — static imports would
// hoist above these assignments.
process.env.DATABASE_PATH = ":memory:";
process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), "workforce-test-"));

const { runMigrations } = await import("../db/index.js");
runMigrations();
