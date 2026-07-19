import type { ModelInfo, ProviderHealth } from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { getApiKey } from "../services/api-key-service.js";
import { HEALTH_TIMEOUT_MS, jsonFetch, parseSseJson, sseFetch } from "./http.js";
import type { ChatMessage, ChatOptions, ProviderAdapter } from "./types.js";

const BASE_URL = "https://api.anthropic.com/v1";
const API_VERSION = "2023-06-01";
const MAX_TOKENS = 4096;

interface AnthropicModelsResponse {
  data: Array<{ id: string; display_name?: string }>;
}

interface AnthropicMessageResponse {
  content: Array<{ type: string; text?: string }>;
}

interface AnthropicStreamEvent {
  type: string;
  delta?: { type: string; text?: string };
}

/** Anthropic wants system text as a top-level param, not a message role. */
function splitSystem(messages: ChatMessage[]): {
  system: string | undefined;
  turns: Array<{ role: "user" | "assistant"; content: string }>;
} {
  const systemParts: string[] = [];
  const turns: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const message of messages) {
    if (message.role === "system") systemParts.push(message.content);
    else turns.push({ role: message.role, content: message.content });
  }
  return { system: systemParts.join("\n\n") || undefined, turns };
}

export class AnthropicProvider implements ProviderAdapter {
  readonly id = "anthropic" as const;

  private headers(): Record<string, string> {
    const key = getApiKey(this.id);
    if (!key) {
      throw new AppError(
        422,
        "PROVIDER_NOT_CONFIGURED",
        "Anthropic API key is not configured. Add it in Settings.",
      );
    }
    return {
      "x-api-key": key,
      "anthropic-version": API_VERSION,
      "Content-Type": "application/json",
    };
  }

  async health(): Promise<ProviderHealth> {
    if (!getApiKey(this.id)) {
      return { provider: this.id, ok: false, message: "API key not configured" };
    }
    try {
      await jsonFetch<AnthropicModelsResponse>(`${BASE_URL}/models?limit=1`, {
        headers: this.headers(),
        timeoutMs: HEALTH_TIMEOUT_MS,
        providerLabel: "Anthropic",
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
    const res = await jsonFetch<AnthropicModelsResponse>(
      `${BASE_URL}/models?limit=100`,
      { headers: this.headers(), providerLabel: "Anthropic" },
    );
    return res.data
      .map((m) => ({ id: m.id, name: m.display_name ?? m.id, provider: this.id }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  private body(messages: ChatMessage[], options: ChatOptions, stream: boolean) {
    const { system, turns } = splitSystem(messages);
    return JSON.stringify({
      model: options.model,
      max_tokens: MAX_TOKENS,
      system,
      messages: turns,
      temperature: options.temperature,
      stream,
    });
  }

  async chat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
    const res = await jsonFetch<AnthropicMessageResponse>(`${BASE_URL}/messages`, {
      method: "POST",
      headers: this.headers(),
      body: this.body(messages, options, false),
      providerLabel: "Anthropic",
    });
    return res.content
      .filter((block) => block.type === "text")
      .map((block) => block.text ?? "")
      .join("");
  }

  async *stream(messages: ChatMessage[], options: ChatOptions): AsyncIterable<string> {
    const lines = sseFetch(`${BASE_URL}/messages`, {
      method: "POST",
      headers: this.headers(),
      body: this.body(messages, options, true),
      providerLabel: "Anthropic",
      externalSignal: options.signal,
    });

    for await (const data of lines) {
      const event = parseSseJson<AnthropicStreamEvent>(data);
      if (!event) continue;
      if (event.type === "message_stop") return;
      if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
        const text = event.delta.text;
        if (text) yield text;
      }
    }
  }

  async generate(prompt: string, options: ChatOptions): Promise<string> {
    return this.chat([{ role: "user", content: prompt }], options);
  }

  async embeddings(): Promise<number[]> {
    throw new AppError(501, "NOT_SUPPORTED", "Anthropic does not offer an embeddings API");
  }
}
