import { Router } from "express";
import { count } from "drizzle-orm";
import type { WorkforceStats } from "@workforce/shared";
import { db } from "../db/index.js";
import { employees, projects, teams } from "../db/schema.js";
import { sendData } from "../lib/api.js";

export const statsRouter = Router();

statsRouter.get("/", (_req, res) => {
  const stats: WorkforceStats = {
    teams: db.select({ value: count() }).from(teams).get()?.value ?? 0,
    employees: db.select({ value: count() }).from(employees).get()?.value ?? 0,
    projects: db.select({ value: count() }).from(projects).get()?.value ?? 0,
  };
  sendData(res, stats);
});
