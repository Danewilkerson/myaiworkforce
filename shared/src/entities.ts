import { z } from "zod";
import { aiProviderSchema } from "./providers.js";

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------

// NOTE on schema structure: update schemas are built from plain validators
// (no .default()). A field with a default inside .partial() gets its default
// filled in for missing keys under Zod 4, which would make partial updates
// silently reset omitted fields.

const teamFields = {
  name: z.string().min(1).max(100),
  description: z.string().max(500),
};

export const teamSchema = z.object({
  id: z.string(),
  ...teamFields,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Team = z.infer<typeof teamSchema>;

export const createTeamSchema = z.object({
  ...teamFields,
  description: teamFields.description.default(""),
});
export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const updateTeamSchema = z.object(teamFields).partial();
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;

// ---------------------------------------------------------------------------
// Employee
// ---------------------------------------------------------------------------

const employeeFields = {
  name: z.string().min(1).max(100),
  role: z.string().min(1).max(100),
  responsibilities: z.string().max(2000),
  skills: z.array(z.string().min(1).max(50)),
  systemPrompt: z.string().max(10_000),
  provider: aiProviderSchema,
  model: z.string().max(200),
  temperature: z.number().min(0).max(2),
  enabled: z.boolean(),
};

export const employeeSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  ...employeeFields,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Employee = z.infer<typeof employeeSchema>;

export const createEmployeeSchema = z.object({
  teamId: z.string(),
  ...employeeFields,
  responsibilities: employeeFields.responsibilities.default(""),
  skills: employeeFields.skills.default([]),
  systemPrompt: employeeFields.systemPrompt.default(""),
  provider: employeeFields.provider.default("ollama"),
  model: employeeFields.model.default(""),
  temperature: employeeFields.temperature.default(0.7),
  enabled: employeeFields.enabled.default(true),
});
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = z.object(employeeFields).partial();
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

// ---------------------------------------------------------------------------
// Project & Task
// ---------------------------------------------------------------------------

export const PROJECT_STATUSES = ["active", "archived"] as const;
export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

const projectFields = {
  name: z.string().min(1).max(100),
  description: z.string().max(2000),
  status: projectStatusSchema,
};

export const projectSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  ...projectFields,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof projectSchema>;

export const createProjectSchema = z.object({
  teamId: z.string(),
  name: projectFields.name,
  description: projectFields.description.default(""),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z.object(projectFields).partial();
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const TASK_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "failed",
] as const;
export const taskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

const taskFields = {
  title: z.string().min(1).max(200),
  description: z.string().max(5000),
  status: taskStatusSchema,
  assignedEmployeeId: z.string().nullable(),
};

export const taskSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  ...taskFields,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Task = z.infer<typeof taskSchema>;

export const createTaskSchema = z.object({
  projectId: z.string(),
  title: taskFields.title,
  description: taskFields.description.default(""),
  assignedEmployeeId: taskFields.assignedEmployeeId.default(null),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z.object(taskFields).partial();
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

// ---------------------------------------------------------------------------
// Task runs — one row per orchestration run of a task
// ---------------------------------------------------------------------------

export const RUN_STATUSES = ["running", "completed", "failed", "cancelled"] as const;
export const runStatusSchema = z.enum(RUN_STATUSES);
export type RunStatus = z.infer<typeof runStatusSchema>;

export const taskRunSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  status: runStatusSchema,
  error: z.string().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
});
export type TaskRun = z.infer<typeof taskRunSchema>;

// ---------------------------------------------------------------------------
// Conversation messages
// ---------------------------------------------------------------------------

export const MESSAGE_ROLES = ["system", "user", "assistant"] as const;
export const messageRoleSchema = z.enum(MESSAGE_ROLES);
export type MessageRole = z.infer<typeof messageRoleSchema>;

/** Generation details recorded alongside assistant messages. */
export const messageMetadataSchema = z.object({
  provider: z.string().optional(),
  model: z.string().optional(),
  durationMs: z.number().optional(),
  promptTokens: z.number().optional(),
  completionTokens: z.number().optional(),
});
export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

export const messageSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  /** The orchestration run this message belongs to (null for manual notes). */
  runId: z.string().nullable(),
  employeeId: z.string().nullable(),
  role: messageRoleSchema,
  content: z.string(),
  /** Monotonic position within the task's conversation; stable ordering. */
  sequence: z.number().int(),
  metadata: messageMetadataSchema.nullable(),
  createdAt: z.string(),
});
export type Message = z.infer<typeof messageSchema>;

// ---------------------------------------------------------------------------
// Enriched read models returned by list endpoints
// ---------------------------------------------------------------------------

export type TeamWithCount = Team & { employeeCount: number };

export type ProjectWithMeta = Project & {
  teamName: string;
  taskCount: number;
  completedTaskCount: number;
};

export type TaskWithAssignee = Task & {
  assignedEmployeeName: string | null;
};

export type MessageWithEmployee = Message & {
  employeeName: string | null;
  employeeRole: string | null;
};
