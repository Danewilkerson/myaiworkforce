import { eq } from "drizzle-orm";
import type { AiProvider } from "@workforce/shared";
import { db } from "../db/index.js";
import { settings } from "../db/schema.js";
import { decryptSecret, encryptSecret } from "../lib/crypto.js";
import { logger } from "../lib/logger.js";

const keyName = (provider: AiProvider) => `apiKey:${provider}`;

/** The decrypted API key for a provider, or undefined if not configured. */
export function getApiKey(provider: AiProvider): string | undefined {
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, keyName(provider)))
    .get();
  if (!row) return undefined;
  try {
    return decryptSecret(row.value);
  } catch (error) {
    // Encryption key file was lost or replaced; the stored key is unusable.
    logger.error({ err: error, provider }, "failed to decrypt stored API key");
    return undefined;
  }
}

export function hasApiKey(provider: AiProvider): boolean {
  return getApiKey(provider) !== undefined;
}

/** Masked hint for the UI, e.g. "••••abcd". */
export function getApiKeyHint(provider: AiProvider): string | undefined {
  const key = getApiKey(provider);
  if (!key) return undefined;
  return `••••${key.slice(-4)}`;
}

/** Store (encrypted) or, with an empty string, remove a provider's API key. */
export function setApiKey(provider: AiProvider, apiKey: string): void {
  if (!apiKey) {
    db.delete(settings).where(eq(settings.key, keyName(provider))).run();
    return;
  }
  const value = encryptSecret(apiKey);
  db.insert(settings)
    .values({ key: keyName(provider), value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: new Date().toISOString() },
    })
    .run();
}
