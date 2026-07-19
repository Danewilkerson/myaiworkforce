import type { ModelInfo, ProviderHealth } from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { getApiKey } from "../services/api-key-service.js";
import { HEALTH_TIMEOUT_MS, jsonFetch, parseSseJson, sseFetch } from "./http.js";
import type { ChatMessage, ChatOptions, ProviderAdapter } from "./types.js";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

interface GeminiModelsResponse {
  models: Array<{
    name: string;
    displayName?: string;
    supportedGenerationMethods?: string[];
  }>;
}

interface GeminiContent {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

interface GeminiGenerateResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

interface GeminiEmbedResponse {
  embedding: { values: number[] };
}

/** Gemini separates the system prompt and uses user/model roles. */
function toGeminiRequest(messages: ChatMessage[], options: ChatOptions) {
  const systemParts: string[] = [];
  const contents: GeminiContent[] = [];
  for (const message of messages) {
    if (message.role === "system") {
      systemParts.push(message.content);
    } else {
      contents.push({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      });
    }
  }
  return JSON.stringify({
    contents,
    systemInstruction: systemParts.length
      ? { parts: [{ text: systemParts.join("\n\n") }] }
      : undefined,
    generationConfig: { temperature: options.temperature },
  });
}

function textOf(res: GeminiGenerateResponse): string {
  return (res.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("");
}

export class GoogleProvider implements ProviderAdapter {
  readonly id = "google" as const;

  private headers(): Record<string, string> {
    const key = getApiKey(this.id);
    if (!key) {
      throw new AppError(
        422,
        "PROVIDER_NOT_CONFIGURED",
        "Google Gemini API key is not configured. Add it in Settings.",
      );
    }
    return { "x-goog-api-key": key, "Content-Type": "application/json" };
  }

  async health(): Promise<ProviderHealth> {
    if (!getApiKey(this.id)) {
      return { provider: this.id, ok: false, message: "API key not configured" };
    }
    try {
      await jsonFetch<GeminiModelsResponse>(`${BASE_URL}/models?pageSize=1`, {
        headers: this.headers(),
        timeoutMs: HEALTH_TIMEOUT_MS,
        providerLabel: "Google Gemini",
      });
      return { provider: this.id, ok: true, message: "Connected" };
    } catch (error) {
      return {
        provider: this.id,
        ok: false,
        message: error instanceof AppError ? error.message : "Unreachable",
      };
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    const res = await jsonFetch<GeminiModelsResponse>(
      `${BASE_URL}/models?pageSize=200`,
      { headers: this.headers(), providerLabel: "Google Gemini" },
    );
    return (res.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => ({
        id: m.name.replace(/^models\//, ""),
        name: m.displayName ?? m.name.replace(/^models\//, ""),
        provider: this.id,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async chat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
    const res = await jsonFetch<GeminiGenerateResponse>(
      `${BASE_URL}/models/${options.model}:generateContent`,
      {
        method: "POST",
        headers: this.headers(),
        body: toGeminiRequest(messages, options),
        providerLabel: "Google Gemini",
      },
    );
    return textOf(res);
  }

  async *stream(messages: ChatMessage[], options: ChatOptions): AsyncIterable<string> {
    const lines = sseFetch(
      `${BASE_URL}/models/${options.model}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        headers: this.headers(),
        body: toGeminiRequest(messages, options),
        providerLabel: "Google Gemini",
        externalSignal: options.signal,
      },
    );

    for await (const data of lines) {
      const parsed = parseSseJson<GeminiGenerateResponse>(data);
      if (!parsed) continue;
      const text = textOf(parsed);
      if (text) yield text;
    }
  }

  async generate(prompt: string, options: ChatOptions): Promise<string> {
    return this.chat([{ role: "user", content: prompt }], options);
  }

  async embeddings(input: string, options: { model: string }): Promise<number[]> {
    const res = await jsonFetch<GeminiEmbedResponse>(
      `${BASE_URL}/models/${options.model}:embedContent`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ content: { parts: [{ text: input }] } }),
        providerLabel: "Google Gemini",
      },
    );
    return res.embedding.values;
  }
}
