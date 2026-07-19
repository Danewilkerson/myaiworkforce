import { describe, expect, it } from "vitest";
import type { RunEvent } from "@workforce/shared";
import { ApiClientError } from "@/lib/api-client";
import { readRunEvents } from "./use-task-run";

function sseResponse(frames: string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const frame of frames) controller.enqueue(encoder.encode(frame));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream" },
  });
}

async function collect(res: Response): Promise<RunEvent[]> {
  const events: RunEvent[] = [];
  for await (const event of readRunEvents(res)) events.push(event);
  return events;
}

describe("readRunEvents", () => {
  it("parses SSE frames into run events", async () => {
    const events = await collect(
      sseResponse([
        'data: {"type":"delta","content":"Hello"}\n\n',
        'data: {"type":"delta","content":" world"}\n\n',
      ]),
    );
    expect(events).toEqual([
      { type: "delta", content: "Hello" },
      { type: "delta", content: " world" },
    ]);
  });

  it("handles frames split across network chunks", async () => {
    const frame = 'data: {"type":"delta","content":"chunked"}\n\n';
    const events = await collect(
      sseResponse([frame.slice(0, 15), frame.slice(15)]),
    );
    expect(events).toEqual([{ type: "delta", content: "chunked" }]);
  });

  it("handles multiple frames arriving in one chunk", async () => {
    const events = await collect(
      sseResponse([
        'data: {"type":"delta","content":"a"}\n\ndata: {"type":"delta","content":"b"}\n\n',
      ]),
    );
    expect(events).toHaveLength(2);
  });

  it("throws ApiClientError for a JSON error response (e.g. 409)", async () => {
    const errorResponse = () =>
      new Response(
        JSON.stringify({
          ok: false,
          error: { code: "RUN_IN_PROGRESS", message: "already running" },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    await expect(collect(errorResponse())).rejects.toBeInstanceOf(ApiClientError);
    await expect(collect(errorResponse())).rejects.toMatchObject({
      code: "RUN_IN_PROGRESS",
    });
  });
});
