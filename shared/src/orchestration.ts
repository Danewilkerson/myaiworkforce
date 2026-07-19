import { z } from "zod";
import type {
  MessageWithEmployee,
  TaskRun,
  TaskStatus,
} from "./entities.js";

// ---------------------------------------------------------------------------
// Starting a run
// ---------------------------------------------------------------------------

export const startRunSchema = z.object({
  /** Optional user instruction persisted as a user message before the run. */
  instruction: z.string().max(10_000).optional(),
});
export type StartRunInput = z.infer<typeof startRunSchema>;

// ---------------------------------------------------------------------------
// Pipeline steps
// ---------------------------------------------------------------------------

export const RUN_STEP_KINDS = ["plan", "work", "review"] as const;
export type RunStepKind = (typeof RUN_STEP_KINDS)[number];

export const RUN_STEP_LABELS: Record<RunStepKind, string> = {
  plan: "Planning",
  work: "Working",
  review: "Reviewing",
};

// ---------------------------------------------------------------------------
// Server-sent events emitted while a run executes
// ---------------------------------------------------------------------------

export type RunEvent =
  /** Run row created; the pipeline is starting. */
  | { type: "run"; run: TaskRun }
  /** Task status and/or assignment changed. */
  | {
      type: "task_status";
      status: TaskStatus;
      assignedEmployeeId: string | null;
    }
  /** An employee started a pipeline step. */
  | {
      type: "step";
      kind: RunStepKind;
      employeeId: string;
      employeeName: string;
      employeeRole: string;
    }
  /** Token delta for the step currently in progress. */
  | { type: "delta"; content: string }
  /** A message was persisted (user instruction or a completed step). */
  | { type: "message"; message: MessageWithEmployee }
  /** The run finished successfully. */
  | { type: "done"; run: TaskRun }
  /** The run failed; the run row records the error. */
  | { type: "error"; code: string; message: string };
