import { desc, eq, max } from "drizzle-orm";
import { nanoid } from "nanoid";
import type {
  MessageMetadata,
  MessageRole,
  MessageWithEmployee,
  TaskRun,
} from "@workforce/shared";
import { db } from "../db/index.js";
import { employees, messages, taskRuns } from "../db/schema.js";
import { AppError } from "../lib/errors.js";

export function createRun(taskId: string): TaskRun {
  return db.insert(taskRuns).values({ id: nanoid(), taskId }).returning().get();
}

export function getRun(id: string): TaskRun {
  const run = db.select().from(taskRuns).where(eq(taskRuns.id, id)).get();
  if (!run) throw AppError.notFound("Run", id);
  return run;
}

export function listRunsByTask(taskId: string): TaskRun[] {
  return db
    .select()
    .from(taskRuns)
    .where(eq(taskRuns.taskId, taskId))
    .orderBy(desc(taskRuns.startedAt))
    .all();
}

export function finishRun(
  id: string,
  status: "completed" | "failed" | "cancelled",
  error?: string,
): TaskRun {
  const run = db
    .update(taskRuns)
    .set({ status, error: error ?? null, finishedAt: new Date().toISOString() })
    .where(eq(taskRuns.id, id))
    .returning()
    .get();
  if (!run) throw AppError.notFound("Run", id);
  return run;
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export interface AppendMessageInput {
  taskId: string;
  runId: string | null;
  employeeId: string | null;
  role: MessageRole;
  content: string;
  metadata?: MessageMetadata;
}

/**
 * Persist a message at the next sequence position for the task. better-sqlite3
 * is synchronous, so max+1 cannot race within this process.
 */
export function appendMessage(input: AppendMessageInput): MessageWithEmployee {
  const current = db
    .select({ value: max(messages.sequence) })
    .from(messages)
    .where(eq(messages.taskId, input.taskId))
    .get();
  const sequence = (current?.value ?? -1) + 1;

  const row = db
    .insert(messages)
    .values({
      id: nanoid(),
      taskId: input.taskId,
      runId: input.runId,
      employeeId: input.employeeId,
      role: input.role,
      content: input.content,
      sequence,
      metadata: input.metadata ?? null,
    })
    .returning()
    .get();

  const employee = input.employeeId
    ? db
        .select({ name: employees.name, role: employees.role })
        .from(employees)
        .where(eq(employees.id, input.employeeId))
        .get()
    : undefined;

  return {
    ...row,
    metadata: row.metadata ?? null,
    employeeName: employee?.name ?? null,
    employeeRole: employee?.role ?? null,
  };
}
