import { Router } from "express";
import { LOCAL_PROVIDERS, aiProviderSchema, updateProviderKeySchema } from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { sendData } from "../lib/api.js";
import { asyncHandler } from "../lib/async-handler.js";
import { getProvider, listProviders } from "../providers/registry.js";
import { setApiKey } from "../services/api-key-service.js";

export const providersRouter = Router();

providersRouter.get("/", (_req, res) => {
  sendData(res, listProviders());
});

providersRouter.put("/:provider/key", (req, res) => {
  const provider = aiProviderSchema.parse(req.params.provider);
  if (LOCAL_PROVIDERS.includes(provider)) {
    throw AppError.badRequest(`${provider} runs locally and does not use an API key`);
  }
  const { apiKey } = updateProviderKeySchema.parse(req.body);
  setApiKey(provider, apiKey);
  sendData(res, listProviders().find((p) => p.id === provider));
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
