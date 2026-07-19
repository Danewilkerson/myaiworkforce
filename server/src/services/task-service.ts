import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type {
  CreateTaskInput,
  MessageWithEmployee,
  Task,
  TaskWithAssignee,
  UpdateTaskInput,
} from "@workforce/shared";
import { db } from "../db/index.js";
import { employees, messages, projects, tasks } from "../db/schema.js";
import { AppError } from "../lib/errors.js";

export function listTasksByProject(projectId: string): TaskWithAssignee[] {
  return db
    .select({
      id: tasks.id,
      projectId: tasks.projectId,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      assignedEmployeeId: tasks.assignedEmployeeId,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
      assignedEmployeeName: employees.name,
    })
    .from(tasks)
    .leftJoin(employees, eq(employees.id, tasks.assignedEmployeeId))
    .where(eq(tasks.projectId, projectId))
    .orderBy(tasks.createdAt)
    .all();
}

export function getTask(id: string): Task {
  const task = db.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!task) throw AppError.notFound("Task", id);
  return task;
}

function assertEmployeeExists(employeeId: string): void {
  const employee = db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .get();
  if (!employee) throw AppError.notFound("Employee", employeeId);
}

export function createTask(input: CreateTaskInput): Task {
  const project = db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.id, input.projectId))
    .get();
  if (!project) throw AppError.notFound("Project", input.projectId);
  if (input.assignedEmployeeId) assertEmployeeExists(input.assignedEmployeeId);

  return db
    .insert(tasks)
    .values({ id: nanoid(), ...input })
    .returning()
    .get();
}

export function updateTask(id: string, input: UpdateTaskInput): Task {
  if (input.assignedEmployeeId) assertEmployeeExists(input.assignedEmployeeId);

  const task = db
    .update(tasks)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(tasks.id, id))
    .returning()
    .get();
  if (!task) throw AppError.notFound("Task", id);
  return task;
}

export function deleteTask(id: string): void {
  const deleted = db.delete(tasks).where(eq(tasks.id, id)).returning().get();
  if (!deleted) throw AppError.notFound("Task", id);
}

// ---------------------------------------------------------------------------
// Conversation history
// ---------------------------------------------------------------------------

export function listMessagesByTask(taskId: string): MessageWithEmployee[] {
  getTask(taskId);
  const rows = db
    .select({
      id: messages.id,
      taskId: messages.taskId,
      runId: messages.runId,
      employeeId: messages.employeeId,
      role: messages.role,
      content: messages.content,
      sequence: messages.sequence,
      metadata: messages.metadata,
      createdAt: messages.createdAt,
      employeeName: employees.name,
      employeeRole: employees.role,
    })
    .from(messages)
    .leftJoin(employees, eq(employees.id, messages.employeeId))
    .where(eq(messages.taskId, taskId))
    .orderBy(messages.sequence, messages.createdAt)
    .all();
  return rows.map((row) => ({ ...row, metadata: row.metadata ?? null }));
}
