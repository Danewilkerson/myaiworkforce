import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  ApiResponse,
  MessageWithEmployee,
  RunEvent,
  RunStepKind,
} from "@workforce/shared";
import { ApiClientError } from "@/lib/api-client";
import { projectKeys } from "./api";

export interface ActiveStep {
  kind: RunStepKind;
  employeeName: string;
  employeeRole: string;
}

interface RunState {
  isRunning: boolean;
  /** The pipeline step currently generating, if any. */
  step: ActiveStep | null;
  /** Token stream accumulated for the current step. */
  streamText: string;
}

const IDLE: RunState = { isRunning: false, step: null, streamText: "" };

export async function* readRunEvents(res: Response): AsyncGenerator<RunEvent> {
  if (!res.headers.get("content-type")?.includes("text/event-stream")) {
    const body = (await res.json()) as ApiResponse<never>;
    if (!body.ok) {
      throw new ApiClientError(body.error.code, body.error.message, body.error.details);
    }
    return;
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary: number;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const data = frame
        .split("\n")
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice(6))
        .join("\n");
      if (data) yield JSON.parse(data) as RunEvent;
    }
  }
}

/**
 * Starts orchestration runs for a task and follows the server-sent event
 * stream, updating the messages cache live as each step completes.
 */
export function useTaskRun(taskId: string | undefined, projectId: string) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<RunState>(IDLE);
  const abortRef = useRef<AbortController | null>(null);

  const invalidate = useCallback(() => {
    if (taskId) {
      void queryClient.invalidateQueries({ queryKey: projectKeys.messages(taskId) });
    }
    void queryClient.invalidateQueries({ queryKey: projectKeys.tasks(projectId) });
    void queryClient.invalidateQueries({ queryKey: projectKeys.all });
  }, [queryClient, taskId, projectId]);

  const start = useCallback(
    async (instruction?: string) => {
      if (!taskId || abortRef.current) return;
      const controller = new AbortController();
      abortRef.current = controller;
      setState({ isRunning: true, step: null, streamText: "" });

      try {
        const res = await fetch(`/api/tasks/${taskId}/runs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(instruction ? { instruction } : {}),
          signal: controller.signal,
        });

        for await (const event of readRunEvents(res)) {
          switch (event.type) {
            case "step":
              setState({
                isRunning: true,
                step: {
                  kind: event.kind,
                  employeeName: event.employeeName,
                  employeeRole: event.employeeRole,
                },
                streamText: "",
              });
              break;
            case "delta":
              setState((prev) => ({ ...prev, streamText: prev.streamText + event.content }));
              break;
            case "message":
              queryClient.setQueryData<MessageWithEmployee[]>(
                projectKeys.messages(taskId),
                (existing) => [...(existing ?? []), event.message],
              );
              setState((prev) => ({ ...prev, step: null, streamText: "" }));
              break;
            case "task_status":
              void queryClient.invalidateQueries({ queryKey: projectKeys.tasks(projectId) });
              break;
            case "error":
              toast.error(event.message);
              break;
            case "run":
            case "done":
              break;
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          toast.error(error instanceof Error ? error.message : "Run failed");
        }
      } finally {
        abortRef.current = null;
        setState(IDLE);
        invalidate();
      }
    },
    [taskId, projectId, queryClient, invalidate],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { ...state, start, cancel };
}
