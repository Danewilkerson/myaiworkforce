import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type {
  CreateEmployeeInput,
  Employee,
  UpdateEmployeeInput,
} from "@workforce/shared";
import { db } from "../db/index.js";
import { employees, teams } from "../db/schema.js";
import { AppError } from "../lib/errors.js";

export function listEmployeesByTeam(teamId: string): Employee[] {
  return db
    .select()
    .from(employees)
    .where(eq(employees.teamId, teamId))
    .orderBy(employees.createdAt)
    .all();
}

export function getEmployee(id: string): Employee {
  const employee = db.select().from(employees).where(eq(employees.id, id)).get();
  if (!employee) throw AppError.notFound("Employee", id);
  return employee;
}

export function createEmployee(input: CreateEmployeeInput): Employee {
  const team = db.select().from(teams).where(eq(teams.id, input.teamId)).get();
  if (!team) throw AppError.notFound("Team", input.teamId);

  return db
    .insert(employees)
    .values({ id: nanoid(), ...input })
    .returning()
    .get();
}

export function updateEmployee(id: string, input: UpdateEmployeeInput): Employee {
  const employee = db
    .update(employees)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(employees.id, id))
    .returning()
    .get();
  if (!employee) throw AppError.notFound("Employee", id);
  return employee;
}

export function deleteEmployee(id: string): void {
  const deleted = db.delete(employees).where(eq(employees.id, id)).returning().get();
  if (!deleted) throw AppError.notFound("Employee", id);
}
