import type { AiProvider, MessageRole, ModelInfo, ProviderHealth } from "@workforce/shared";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

export interface ChatOptions {
  model: string;
  temperature?: number;
  /** Abort in-flight generation (e.g. when a run is cancelled). */
  signal?: AbortSignal;
}

/**
 * Every AI provider implements this interface. The rest of the app only
 * talks to providers through it — never directly from UI components or
 * feature code.
 */
export interface ProviderAdapter {
  readonly id: AiProvider;

  /** Cheap connectivity check (e.g. version endpoint). */
  health(): Promise<ProviderHealth>;

  /** Models currently available on this provider. */
  listModels(): Promise<ModelInfo[]>;

  /** Single-turn or multi-turn chat completion. */
  chat(messages: ChatMessage[], options: ChatOptions): Promise<string>;

  /** Streaming chat completion, yielding content deltas. */
  stream(messages: ChatMessage[], options: ChatOptions): AsyncIterable<string>;

  /** Raw text completion from a prompt. */
  generate(prompt: string, options: ChatOptions): Promise<string>;

  /** Embedding vector for the given input text. */
  embeddings(input: string, options: { model: string }): Promise<number[]>;
}
