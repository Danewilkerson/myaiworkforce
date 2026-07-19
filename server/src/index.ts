import { createApp } from "./app.js";
import { config } from "./config.js";
import { runMigrations } from "./db/index.js";
import { logger } from "./lib/logger.js";

runMigrations();

const app = createApp();

app.listen(config.port, () => {
  logger.info(`AI Workforce Builder API listening on http://localhost:${config.port}`);
});
