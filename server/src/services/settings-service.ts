import { eq } from "drizzle-orm";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type UpdateSettingsInput,
} from "@workforce/shared";
import { db } from "../db/index.js";
import { settings } from "../db/schema.js";

function getValue(key: string): string | undefined {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value;
}

export function getSettings(): AppSettings {
  return {
    ollamaBaseUrl: getValue("ollamaBaseUrl") ?? DEFAULT_SETTINGS.ollamaBaseUrl,
  };
}

export function updateSettings(input: UpdateSettingsInput): AppSettings {
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: new Date().toISOString() },
      })
      .run();
  }
  return getSettings();
}
