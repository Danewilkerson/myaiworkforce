import {
  AI_PROVIDERS,
  AI_PROVIDER_LABELS,
  LOCAL_PROVIDERS,
  aiProviderSchema,
  type AiProvider,
  type ProviderInfo,
} from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { OllamaProvider } from "./ollama.js";
import type { ProviderAdapter } from "./types.js";

/**
 * Central registry of provider adapters. Cloud providers are added here in
 * Phase 6; anything not registered is reported as unavailable.
 */
const adapters = new Map<AiProvider, ProviderAdapter>([
  ["ollama", new OllamaProvider()],
]);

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
  return AI_PROVIDERS.map((id) => ({
    id,
    label: AI_PROVIDER_LABELS[id],
    local: LOCAL_PROVIDERS.includes(id),
    available: adapters.has(id),
  }));
}
