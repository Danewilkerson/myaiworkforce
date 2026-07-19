import { z } from "zod";
import type { AiProvider } from "./providers.js";

/** A model detected from (or known to) an AI provider. */
export interface ModelInfo {
  /** Identifier used when calling the provider (e.g. "llama3.1:8b"). */
  id: string;
  name: string;
  provider: AiProvider;
  sizeBytes?: number;
  family?: string;
  modifiedAt?: string;
  capabilities?: string[];
}

export interface ProviderHealth {
  provider: AiProvider;
  ok: boolean;
  /** Human-readable status, e.g. version string or error summary. */
  message?: string;
}

/** Provider metadata surfaced to the UI. */
export interface ProviderInfo {
  id: AiProvider;
  label: string;
  local: boolean;
  /** Whether the provider is usable right now (implemented + configured). */
  available: boolean;
  /** Whether an API key is stored (always true for local providers). */
  configured: boolean;
  /** Masked hint of the stored key, e.g. "••••abcd". Never the key itself. */
  keyHint?: string;
}

export const updateProviderKeySchema = z.object({
  /** The raw API key; an empty string removes the stored key. */
  apiKey: z.string().trim().max(500),
});
export type UpdateProviderKeyInput = z.infer<typeof updateProviderKeySchema>;

// ---------------------------------------------------------------------------
// App settings
// ---------------------------------------------------------------------------

export const appSettingsSchema = z.object({
  ollamaBaseUrl: z.url(),
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const updateSettingsSchema = appSettingsSchema.partial();
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  ollamaBaseUrl: "http://localhost:11434",
};
