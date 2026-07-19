import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
// Type-only import so drizzle-kit (which loads this file with a CJS loader
// that can't resolve the shared package at runtime) never requires it.
import type {
  AiProvider,
  MessageMetadata,
  MessageRole,
  ProjectStatus,
  RunStatus,
  TaskStatus,
} from "@workforce/shared";

// Timestamps are stored as ISO-8601 text and enums as plain text so the
// schema maps cleanly onto PostgreSQL later.

const id = () => text("id").primaryKey();
const createdAt = () =>
  text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString());
const updatedAt = () =>
  text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString());

/** Simple key-value store for app configuration (e.g. provider URLs). */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

export const teams = sqliteTable("teams", {
  id: id(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const employees = sqliteTable(
  "employees",
  {
    id: id(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role").notNull(),
    responsibilities: text("responsibilities").notNull().default(""),
    /** JSON-encoded string array. */
    skills: text("skills", { mode: "json" }).$type<string[]>().notNull().default([]),
    systemPrompt: text("system_prompt").notNull().default(""),
    provider: text("provider").$type<AiProvider>().notNull().default("ollama"),
    model: text("model").notNull().default(""),
    temperature: real("temperature").notNull().default(0.7),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("employees_team_id_idx").on(t.teamId)],
);

export const projects = sqliteTable(
  "projects",
  {
    id: id(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").$type<ProjectStatus>().notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("projects_team_id_idx").on(t.teamId)],
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").$type<TaskStatus>().notNull().default("pending"),
    assignedEmployeeId: text("assigned_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("tasks_project_id_idx").on(t.projectId),
    index("tasks_assigned_employee_id_idx").on(t.assignedEmployeeId),
  ],
);

/** One row per orchestration run of a task (Phase 5 writes these). */
export const taskRuns = sqliteTable(
  "task_runs",
  {
    id: id(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    status: text("status").$type<RunStatus>().notNull().default("running"),
    error: text("error"),
    startedAt: text("started_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    finishedAt: text("finished_at"),
  },
  (t) => [index("task_runs_task_id_idx").on(t.taskId)],
);

export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    // Keep messages when a run row is deleted; the conversation is the record.
    runId: text("run_id").references(() => taskRuns.id, { onDelete: "set null" }),
    employeeId: text("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    role: text("role").$type<MessageRole>().notNull(),
    content: text("content").notNull(),
    /** Monotonic position within the task's conversation; stable ordering. */
    sequence: integer("sequence").notNull().default(0),
    metadata: text("metadata", { mode: "json" }).$type<MessageMetadata>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("messages_task_id_idx").on(t.taskId),
    index("messages_run_id_idx").on(t.runId),
  ],
);
