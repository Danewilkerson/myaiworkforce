import { Router } from "express";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { sendData } from "../lib/api.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  db.run(sql`SELECT 1`);
  sendData(res, {
    status: "ok" as const,
    timestamp: new Date().toISOString(),
  });
});
