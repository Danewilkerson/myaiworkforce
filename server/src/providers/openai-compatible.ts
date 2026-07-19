import {
  AI_PROVIDER_LABELS,
  type AiProvider,
  type ModelInfo,
  type ProviderHealth,
} from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { getApiKey } from "../services/api-key-service.js";
import { HEALTH_TIMEOUT_MS, jsonFetch, parseSseJson, sseFetch } from "./http.js";
import type { ChatMessage, ChatOptions, ProviderAdapter } from "./types.js";

interface ModelsResponse {
  data: Array<{ id: string; name?: string; context_length?: number }>;
}

interface ChatCompletionResponse {
  choices: Array<{ message?: { content?: string }; delta?: { content?: string } }>;
}

interface EmbeddingsResponse {
  data: Array<{ embedding: number[] }>;
}

/**
 * Base adapter for providers that speak the OpenAI chat-completions dialect
 * (OpenAI, OpenRouter, DeepSeek). Subclasses supply the base URL and can
 * filter the model list.
 */
export abstract class OpenAiCompatibleProvider implements ProviderAdapter {
  abstract readonly id: AiProvider;
  protected abstract readonly baseUrl: string;
  /** Whether the provider offers an /embeddings endpoint. */
  protected readonly supportsEmbeddings: boolean = false;

  protected get label(): string {
    return AI_PROVIDER_LABELS[this.id];
  }

  protected apiKey(): string {
    const key = getApiKey(this.id);
    if (!key) {
      throw new AppError(
        422,
        "PROVIDER_NOT_CONFIGURED",
        `${this.label} API key is not configured. Add it in Settings.`,
      );
    }
    return key;
  }

  protected headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey()}`,
      "Content-Type": "application/json",
    };
  }

  /** Restrict the raw model list to chat-capable models. */
  protected filterModel(_id: string): boolean {
    return true;
  }

  async health(): Promise<ProviderHealth> {
    if (!getApiKey(this.id)) {
      return { provider: this.id, ok: false, message: "API key not configured" };
    }
    try {
      await jsonFetch<ModelsResponse>(`${this.baseUrl}/models`, {
        headers: this.headers(),
        timeoutMs: HEALTH_TIMEOUT_MS,
        providerLabel: this.label,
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
    const res = await jsonFetch<ModelsResponse>(`${this.baseUrl}/models`, {
      headers: this.headers(),
      providerLabel: this.label,
    });
    return res.data
      .filter((m) => this.filterModel(m.id))
      .map((m) => ({ id: m.id, name: m.name ?? m.id, provider: this.id }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async chat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
    const res = await jsonFetch<ChatCompletionResponse>(
      `${this.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          model: options.model,
          messages,
          temperature: options.temperature,
        }),
        providerLabel: this.label,
      },
    );
    return res.choices[0]?.message?.content ?? "";
  }

  async *stream(messages: ChatMessage[], options: ChatOptions): AsyncIterable<string> {
    const lines = sseFetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: options.model,
        messages,
        temperature: options.temperature,
        stream: true,
      }),
      providerLabel: this.label,
      externalSignal: options.signal,
    });

    for await (const data of lines) {
      if (data === "[DONE]") return;
      const parsed = parseSseJson<ChatCompletionResponse>(data);
      const content = parsed?.choices?.[0]?.delta?.content;
      if (content) yield content;
    }
  }

  async generate(prompt: string, options: ChatOptions): Promise<string> {
    return this.chat([{ role: "user", content: prompt }], options);
  }

  async embeddings(input: string, options: { model: string }): Promise<number[]> {
    if (!this.supportsEmbeddings) {
      throw new AppError(
        501,
        "NOT_SUPPORTED",
        `${this.label} does not offer an embeddings API`,
      );
    }
    const res = await jsonFetch<EmbeddingsResponse>(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ model: options.model, input }),
      providerLabel: this.label,
    });
    return res.data[0]?.embedding ?? [];
  }
}

// ---------------------------------------------------------------------------
// Concrete providers
// ---------------------------------------------------------------------------

const OPENAI_NON_CHAT =
  /embedding|whisper|tts|audio|realtime|transcribe|image|moderation|dall-e|davinci|babbage|codex/i;

export class OpenAiProvider extends OpenAiCompatibleProvider {
  readonly id = "openai" as const;
  protected readonly baseUrl = "https://api.openai.com/v1";
  protected override readonly supportsEmbeddings = true;

  protected override filterModel(id: string): boolean {
    return !OPENAI_NON_CHAT.test(id);
  }
}

export class OpenRouterProvider extends OpenAiCompatibleProvider {
  readonly id = "openrouter" as const;
  protected readonly baseUrl = "https://openrouter.ai/api/v1";
}

export class DeepSeekProvider extends OpenAiCompatibleProvider {
  readonly id = "deepseek" as const;
  protected readonly baseUrl = "https://api.deepseek.com";
}
