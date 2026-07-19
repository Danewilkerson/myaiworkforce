import { Router } from "express";
import { sendData } from "../lib/api.js";
import { asyncHandler } from "../lib/async-handler.js";
import { getProvider, listProviders } from "../providers/registry.js";

export const providersRouter = Router();

providersRouter.get("/", (_req, res) => {
  sendData(res, listProviders());
});

providersRouter.get(
  "/:provider/health",
  asyncHandler(async (req, res) => {
    const adapter = getProvider(req.params.provider ?? "");
    sendData(res, await adapter.health());
  }),
);

providersRouter.get(
  "/:provider/models",
  asyncHandler(async (req, res) => {
    const adapter = getProvider(req.params.provider ?? "");
    sendData(res, await adapter.listModels());
  }),
);
