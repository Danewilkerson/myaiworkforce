import type {
  Employee,
  MessageWithEmployee,
  RunEvent,
  RunStepKind,
  TaskStatus,
} from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { getProvider } from "../providers/registry.js";
import * as employeeService from "../services/employee-service.js";
import * as projectService from "../services/project-service.js";
import * as runService from "../services/run-service.js";
import * as taskService from "../services/task-service.js";
import * as teamService from "../services/team-service.js";
import { buildStepMessages, type RunContext } from "./prompts.js";
import { findManager, findReviewer, pickAssignee } from "./routing.js";

export type RunEmitter = (event: RunEvent) => void;

interface ActiveRun {
  runId: string;
  controller: AbortController;
}

/** One active run per task; local-first app, single process. */
const activeRuns = new Map<string, ActiveRun>();

export function isTaskRunning(taskId: string): boolean {
  return activeRuns.has(taskId);
}

/** Abort a task's active run. Returns false if nothing was running. */
export function cancelRun(taskId: string): boolean {
  const active = activeRuns.get(taskId);
  if (!active) return false;
  active.controller.abort();
  return true;
}

/**
 * Execute the orchestration pipeline for a task:
 *
 *   route to the best employee -> manager plans -> assignee works ->
 *   reviewer gives feedback
 *
 * Steps stream token deltas through `emit`; each completed step is persisted
 * as a conversation message so future runs share the same memory.
 */
export async function runTask(
  taskId: string,
  instruction: string | undefined,
  emit: RunEmitter,
): Promise<void> {
  if (activeRuns.has(taskId)) {
    throw new AppError(409, "RUN_IN_PROGRESS", "This task already has a run in progress");
  }

  const task = taskService.getTask(taskId);
  const project = projectService.getProject(task.projectId);
  const team = teamService.getTeam(project.teamId);
  const staff = employeeService
    .listEmployeesByTeam(team.id)
    .filter((e) => e.enabled && e.model);
  if (staff.length === 0) {
    throw new AppError(
      422,
      "NO_AVAILABLE_EMPLOYEES",
      "No enabled employees with an assigned model on this team",
    );
  }

  const controller = new AbortController();
  const run = runService.createRun(taskId);
  activeRuns.set(taskId, { runId: run.id, controller });
  emit({ type: "run", run });

  try {
    if (instruction?.trim()) {
      const userMessage = runService.appendMessage({
        taskId,
        runId: run.id,
        employeeId: null,
        role: "user",
        content: instruction.trim(),
      });
      emit({ type: "message", message: userMessage });
    }

    // -- Task routing ------------------------------------------------------
    const explicit = staff.find((e) => e.id === task.assignedEmployeeId);
    const assignee =
      explicit ?? pickAssignee(`${task.title} ${task.description}`, staff);

    setTaskStatus(taskId, "in_progress", assignee.id, emit);

    const ctx: RunContext = { team, project, task, employees: staff };
    const manager = findManager(staff);
    const reviewer = findReviewer(staff);

    const steps: Array<{ kind: RunStepKind; employee: Employee }> = [];
    if (manager && manager.id !== assignee.id) {
      steps.push({ kind: "plan", employee: manager });
    }
    steps.push({ kind: "work", employee: assignee });
    if (reviewer && reviewer.id !== assignee.id) {
      steps.push({ kind: "review", employee: reviewer });
    }

    // -- Collaboration pipeline --------------------------------------------
    for (const step of steps) {
      const message = await executeStep(step.kind, step.employee, ctx, run.id, {
        emit,
        signal: controller.signal,
      });
      emit({ type: "message", message });
    }

    const finished = runService.finishRun(run.id, "completed");
    setTaskStatus(taskId, "completed", assignee.id, emit);
    emit({ type: "done", run: finished });
  } catch (error) {
    if (controller.signal.aborted) {
      const finished = runService.finishRun(run.id, "cancelled", "Cancelled by user");
      // Restore the pre-run status so the task isn't stranded "in progress"
      // with nothing actually running.
      setTaskStatus(taskId, task.status, null, emit);
      emit({ type: "done", run: finished });
      return;
    }
    const message = error instanceof Error ? error.message : "Run failed";
    const code = error instanceof AppError ? error.code : "RUN_FAILED";
    logger.error({ err: error, taskId, runId: run.id }, "task run failed");
    runService.finishRun(run.id, "failed", message);
    setTaskStatus(taskId, "failed", null, emit);
    emit({ type: "error", code, message });
  } finally {
    activeRuns.delete(taskId);
  }
}

async function executeStep(
  kind: RunStepKind,
  employee: Employee,
  ctx: RunContext,
  runId: string,
  io: { emit: RunEmitter; signal: AbortSignal },
): Promise<MessageWithEmployee> {
  io.emit({
    type: "step",
    kind,
    employeeId: employee.id,
    employeeName: employee.name,
    employeeRole: employee.role,
  });

  const history = taskService.listMessagesByTask(ctx.task.id);
  const chat = buildStepMessages(employee, kind, ctx, history);
  const provider = getProvider(employee.provider);

  const startedAt = Date.now();
  let content = "";
  for await (const delta of provider.stream(chat, {
    model: employee.model,
    temperature: employee.temperature,
    signal: io.signal,
  })) {
    content += delta;
    io.emit({ type: "delta", content: delta });
  }

  if (!content.trim()) {
    throw new AppError(
      502,
      "EMPTY_RESPONSE",
      `${employee.name} (${employee.model}) returned an empty response`,
    );
  }

  return runService.appendMessage({
    taskId: ctx.task.id,
    runId,
    employeeId: employee.id,
    role: "assistant",
    content,
    metadata: {
      provider: employee.provider,
      model: employee.model,
      durationMs: Date.now() - startedAt,
    },
  });
}

function setTaskStatus(
  taskId: string,
  status: TaskStatus,
  assignedEmployeeId: string | null,
  emit: RunEmitter,
): void {
  taskService.updateTask(
    taskId,
    assignedEmployeeId ? { status, assignedEmployeeId } : { status },
  );
  emit({ type: "task_status", status, assignedEmployeeId });
}
