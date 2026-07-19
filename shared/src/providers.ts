import { z } from "zod";

/**
 * All AI providers the app knows about. Adding a provider means adding it
 * here and implementing the ProviderAdapter interface on the server.
 */
export const AI_PROVIDERS = [
  "ollama",
  "openai",
  "anthropic",
  "google",
  "openrouter",
  "deepseek",
] as const;

export const aiProviderSchema = z.enum(AI_PROVIDERS);
export type AiProvider = z.infer<typeof aiProviderSchema>;

export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  ollama: "Ollama",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  openrouter: "OpenRouter",
  deepseek: "DeepSeek",
};

/** Providers that run locally and require no API key. */
export const LOCAL_PROVIDERS: readonly AiProvider[] = ["ollama"];
