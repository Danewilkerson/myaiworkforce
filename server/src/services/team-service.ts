import { count, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { CreateTeamInput, Team, UpdateTeamInput } from "@workforce/shared";
import { db } from "../db/index.js";
import { employees, teams } from "../db/schema.js";
import { AppError } from "../lib/errors.js";

export type TeamWithCount = Team & { employeeCount: number };

export function listTeams(): TeamWithCount[] {
  const rows = db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      createdAt: teams.createdAt,
      updatedAt: teams.updatedAt,
      employeeCount: count(employees.id),
    })
    .from(teams)
    .leftJoin(employees, eq(employees.teamId, teams.id))
    .groupBy(teams.id)
    .orderBy(teams.createdAt)
    .all();
  return rows;
}

export function getTeam(id: string): Team {
  const team = db.select().from(teams).where(eq(teams.id, id)).get();
  if (!team) throw AppError.notFound("Team", id);
  return team;
}

export function createTeam(input: CreateTeamInput): Team {
  const team = db
    .insert(teams)
    .values({ id: nanoid(), ...input })
    .returning()
    .get();
  return team;
}

export function updateTeam(id: string, input: UpdateTeamInput): Team {
  const team = db
    .update(teams)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(teams.id, id))
    .returning()
    .get();
  if (!team) throw AppError.notFound("Team", id);
  return team;
}

export function deleteTeam(id: string): void {
  const deleted = db.delete(teams).where(eq(teams.id, id)).returning().get();
  if (!deleted) throw AppError.notFound("Team", id);
}
