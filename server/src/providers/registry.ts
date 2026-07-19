import {
  AI_PROVIDERS,
  AI_PROVIDER_LABELS,
  LOCAL_PROVIDERS,
  aiProviderSchema,
  type AiProvider,
  type ProviderInfo,
} from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { getApiKeyHint, hasApiKey } from "../services/api-key-service.js";
import { AnthropicProvider } from "./anthropic.js";
import { GoogleProvider } from "./google.js";
import { OllamaProvider } from "./ollama.js";
import {
  DeepSeekProvider,
  OpenAiProvider,
  OpenRouterProvider,
} from "./openai-compatible.js";
import type { ProviderAdapter } from "./types.js";

/** Central registry of provider adapters. */
const adapters = new Map<AiProvider, ProviderAdapter>(
  [
    new OllamaProvider(),
    new OpenAiProvider(),
    new AnthropicProvider(),
    new GoogleProvider(),
    new OpenRouterProvider(),
    new DeepSeekProvider(),
  ].map((adapter) => [adapter.id, adapter]),
);

export function getProvider(id: string): ProviderAdapter {
  const provider = aiProviderSchema.safeParse(id);
  if (!provider.success) {
    throw AppError.badRequest(`Unknown provider '${id}'`);
  }
  const adapter = adapters.get(provider.data);
  if (!adapter) {
    throw new AppError(
      501,
      "PROVIDER_NOT_IMPLEMENTED",
      `${AI_PROVIDER_LABELS[provider.data]} support is coming soon`,
    );
  }
  return adapter;
}

export function listProviders(): ProviderInfo[] {
  return AI_PROVIDERS.map((id) => {
    const local = LOCAL_PROVIDERS.includes(id);
    const configured = local || hasApiKey(id);
    return {
      id,
      label: AI_PROVIDER_LABELS[id],
      local,
      configured,
      available: adapters.has(id) && configured,
      keyHint: local ? undefined : getApiKeyHint(id),
    };
  });
}
