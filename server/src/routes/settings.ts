import { Router } from "express";
import { updateSettingsSchema } from "@workforce/shared";
import { sendData } from "../lib/api.js";
import * as settingsService from "../services/settings-service.js";

export const settingsRouter = Router();

settingsRouter.get("/", (_req, res) => {
  sendData(res, settingsService.getSettings());
});

settingsRouter.put("/", (req, res) => {
  const input = updateSettingsSchema.parse(req.body);
  sendData(res, settingsService.updateSettings(input));
});
