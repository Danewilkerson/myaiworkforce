import express from "express";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { healthRouter } from "./routes/health.js";
import { teamsRouter } from "./routes/teams.js";
import { employeesRouter } from "./routes/employees.js";
import { statsRouter } from "./routes/stats.js";
import { providersRouter } from "./routes/providers.js";
import { projectsRouter } from "./routes/projects.js";
import { tasksRouter } from "./routes/tasks.js";
import { runsRouter } from "./routes/runs.js";
import { settingsRouter } from "./routes/settings.js";

export function createApp(): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/api/health" } }));

  app.use("/api/health", healthRouter);
  app.use("/api/teams", teamsRouter);
  app.use("/api/employees", employeesRouter);
  app.use("/api/stats", statsRouter);
  app.use("/api/providers", providersRouter);
  app.use("/api/projects", projectsRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/tasks", runsRouter);
  app.use("/api/settings", settingsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
