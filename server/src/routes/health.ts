import { Router } from "express";
import { sql } from "drizzle-orm";
import type { HealthStatus } from "@workforce/shared";
import { db } from "../db/index.js";
import { sendData } from "../lib/api.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  db.run(sql`SELECT 1`);
  const health: HealthStatus = {
    status: "ok",
    timestamp: new Date().toISOString(),
  };
  sendData(res, health);
});
