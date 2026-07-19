import type { ModelInfo, ProviderHealth } from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { getSettings } from "../services/settings-service.js";
import type { ChatMessage, ChatOptions, ProviderAdapter } from "./types.js";

interface OllamaTagsResponse {
  models: Array<{
    name: string;
    size: number;
    modified_at: string;
    details?: { family?: string };
    capabilities?: string[];
  }>;
}

interface OllamaChatResponse {
  message?: { content: string };
  response?: string;
  done: boolean;
}

const HEALTH_TIMEOUT_MS = 3_000;
const REQUEST_TIMEOUT_MS = 120_000;
// Streams are aborted only when Ollama goes silent, not on total duration —
// long generations are fine as long as tokens keep arriving.
const STREAM_IDLE_TIMEOUT_MS = 60_000;

async function ollamaFetch<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const baseUrl = getSettings().ollamaBaseUrl.replace(/\/$/, "");
  const { timeoutMs = REQUEST_TIMEOUT_MS, ...rest } = init ?? {};

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new AppError(
      502,
      "PROVIDER_UNREACHABLE",
      `Could not reach Ollama at ${baseUrl}. Is it running?`,
      { cause: cause instanceof Error ? cause.message : String(cause) },
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AppError(502, "PROVIDER_ERROR", `Ollama returned ${res.status}`, {
      body: body.slice(0, 500),
    });
  }
  return (await res.json()) as T;
}

export class OllamaProvider implements ProviderAdapter {
  readonly id = "ollama" as const;

  async health(): Promise<ProviderHealth> {
    try {
      const { version } = await ollamaFetch<{ version: string }>("/api/version", {
        timeoutMs: HEALTH_TIMEOUT_MS,
      });
      return { provider: this.id, ok: true, message: `Ollama v${version}` };
    } catch (error) {
      return {
        provider: this.id,
        ok: false,
        message: error instanceof AppError ? error.message : "Unreachable",
      };
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    const data = await ollamaFetch<OllamaTagsResponse>("/api/tags", {
      timeoutMs: HEALTH_TIMEOUT_MS,
    });
    return data.models
      .map((m) => ({
        id: m.name,
        name: m.name,
        provider: this.id,
        sizeBytes: m.size,
        family: m.details?.family || undefined,
        modifiedAt: m.modified_at,
        capabilities: m.capabilities,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async chat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
    const data = await ollamaFetch<OllamaChatResponse>("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        options: { temperature: options.temperature },
      }),
    });
    return data.message?.content ?? "";
  }

  async *stream(
    messages: ChatMessage[],
    options: ChatOptions,
  ): AsyncIterable<string> {
    const baseUrl = getSettings().ollamaBaseUrl.replace(/\/$/, "");
    const controller = new AbortController();
    if (options.signal) {
      const external = options.signal;
      if (external.aborted) controller.abort();
      else external.addEventListener("abort", () => controller.abort(), { once: true });
    }
    let idle = false;
    let idleTimer: NodeJS.Timeout | undefined;
    const resetIdleTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        idle = true;
        controller.abort();
      }, STREAM_IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();
    try {
      let res: Response;
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: options.model,
            messages,
            stream: true,
            options: { temperature: options.temperature },
          }),
          signal: controller.signal,
        });
      } catch (cause) {
        throw new AppError(
          502,
          "PROVIDER_UNREACHABLE",
          `Could not reach Ollama at ${baseUrl}. Is it running?`,
          { cause: cause instanceof Error ? cause.message : String(cause) },
        );
      }
      if (!res.ok || !res.body) {
        throw new AppError(502, "PROVIDER_ERROR", `Ollama returned ${res.status}`);
      }

      const decoder = new TextDecoder();
      let buffer = "";
      for await (const chunk of res.body) {
        resetIdleTimer();
        buffer += decoder.decode(chunk as Uint8Array, { stream: true });
        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          if (!line) continue;
          let parsed: OllamaChatResponse;
          try {
            parsed = JSON.parse(line) as OllamaChatResponse;
          } catch {
            // Skip malformed lines rather than killing the whole stream.
            continue;
          }
          const content = parsed.message?.content;
          if (content) yield content;
          if (parsed.done) return;
        }
      }
    } catch (error) {
      if (idle) {
        throw new AppError(
          504,
          "PROVIDER_TIMEOUT",
          `Ollama stream produced no output for ${STREAM_IDLE_TIMEOUT_MS / 1000}s`,
        );
      }
      throw error;
    } finally {
      clearTimeout(idleTimer);
    }
  }

  async generate(prompt: string, options: ChatOptions): Promise<string> {
    const data = await ollamaFetch<OllamaChatResponse>("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: options.model,
        prompt,
        stream: false,
        options: { temperature: options.temperature },
      }),
    });
    return data.response ?? "";
  }

  async embeddings(input: string, options: { model: string }): Promise<number[]> {
    const data = await ollamaFetch<{ embeddings: number[][] }>("/api/embed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: options.model, input }),
    });
    return data.embeddings[0] ?? [];
  }
}
