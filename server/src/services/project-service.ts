import { count, desc, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import type {
  CreateProjectInput,
  Project,
  ProjectWithMeta,
  UpdateProjectInput,
} from "@workforce/shared";
import { db } from "../db/index.js";
import { projects, tasks, teams } from "../db/schema.js";
import { AppError } from "../lib/errors.js";

export function listProjects(): ProjectWithMeta[] {
  return db
    .select({
      id: projects.id,
      teamId: projects.teamId,
      name: projects.name,
      description: projects.description,
      status: projects.status,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      teamName: teams.name,
      taskCount: count(tasks.id),
      completedTaskCount: sql<number>`coalesce(sum(case when ${tasks.status} = 'completed' then 1 else 0 end), 0)`,
    })
    .from(projects)
    .innerJoin(teams, eq(teams.id, projects.teamId))
    .leftJoin(tasks, eq(tasks.projectId, projects.id))
    .groupBy(projects.id)
    .orderBy(desc(projects.createdAt))
    .all();
}

export function getProject(id: string): Project {
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) throw AppError.notFound("Project", id);
  return project;
}

export function createProject(input: CreateProjectInput): Project {
  const team = db.select().from(teams).where(eq(teams.id, input.teamId)).get();
  if (!team) throw AppError.notFound("Team", input.teamId);

  return db
    .insert(projects)
    .values({ id: nanoid(), ...input })
    .returning()
    .get();
}

export function updateProject(id: string, input: UpdateProjectInput): Project {
  const project = db
    .update(projects)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, id))
    .returning()
    .get();
  if (!project) throw AppError.notFound("Project", id);
  return project;
}

export function deleteProject(id: string): void {
  const deleted = db.delete(projects).where(eq(projects.id, id)).returning().get();
  if (!deleted) throw AppError.notFound("Project", id);
}
