import { pino } from "pino";
import { isDev } from "../config.js";

const isTest = Boolean(process.env.VITEST);

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isTest ? "silent" : isDev ? "debug" : "info"),
  transport:
    isDev && !isTest
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
});
