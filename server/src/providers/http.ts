import { AppError } from "../lib/errors.js";

export const REQUEST_TIMEOUT_MS = 120_000;
export const HEALTH_TIMEOUT_MS = 8_000;
// Streams are aborted only when the provider goes silent, not on total
// duration — long generations are fine as long as tokens keep arriving.
export const STREAM_IDLE_TIMEOUT_MS = 60_000;

interface JsonFetchInit extends RequestInit {
  timeoutMs?: number;
  providerLabel: string;
}

function unreachable(providerLabel: string, cause: unknown): AppError {
  return new AppError(
    502,
    "PROVIDER_UNREACHABLE",
    `Could not reach ${providerLabel}. Check your network connection.`,
    { cause: cause instanceof Error ? cause.message : String(cause) },
  );
}

async function toApiError(providerLabel: string, res: Response): Promise<AppError> {
  const body = await res.text().catch(() => "");
  if (res.status === 401 || res.status === 403) {
    return new AppError(
      502,
      "PROVIDER_AUTH_FAILED",
      `${providerLabel} rejected the API key. Check it in Settings.`,
    );
  }
  if (res.status === 429) {
    return new AppError(
      502,
      "PROVIDER_RATE_LIMITED",
      `${providerLabel} rate limit reached. Try again shortly.`,
    );
  }
  return new AppError(502, "PROVIDER_ERROR", `${providerLabel} returned ${res.status}`, {
    body: body.slice(0, 500),
  });
}

/** JSON request with timeout and consistent provider error mapping. */
export async function jsonFetch<T>(url: string, init: JsonFetchInit): Promise<T> {
  const { timeoutMs = REQUEST_TIMEOUT_MS, providerLabel, ...rest } = init;

  let res: Response;
  try {
    res = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) });
  } catch (cause) {
    throw unreachable(providerLabel, cause);
  }
  if (!res.ok) throw await toApiError(providerLabel, res);
  return (await res.json()) as T;
}

interface SseInit extends RequestInit {
  providerLabel: string;
  externalSignal?: AbortSignal;
}

/**
 * POST to an SSE endpoint and yield the payload of each `data:` line.
 * Applies an idle timeout and honors an external abort signal (cancellation).
 */
export async function* sseFetch(url: string, init: SseInit): AsyncIterable<string> {
  const { providerLabel, externalSignal, ...rest } = init;

  const controller = new AbortController();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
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
      res = await fetch(url, { ...rest, signal: controller.signal });
    } catch (cause) {
      throw unreachable(providerLabel, cause);
    }
    if (!res.ok || !res.body) throw await toApiError(providerLabel, res);

    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of res.body) {
      resetIdleTimer();
      buffer += decoder.decode(chunk as Uint8Array, { stream: true });
      let newlineIndex: number;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
  } catch (error) {
    if (idle) {
      throw new AppError(
        504,
        "PROVIDER_TIMEOUT",
        `${providerLabel} stream produced no output for ${STREAM_IDLE_TIMEOUT_MS / 1000}s`,
      );
    }
    throw error;
  } finally {
    clearTimeout(idleTimer);
  }
}

/** Parse an SSE data payload as JSON, skipping malformed lines. */
export function parseSseJson<T>(data: string): T | undefined {
  try {
    return JSON.parse(data) as T;
  } catch {
    return undefined;
  }
}
