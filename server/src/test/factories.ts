import { nanoid } from "nanoid";
import type { Employee, Project, Task, Team } from "@workforce/shared";
import * as employeeService from "../services/employee-service.js";
import * as projectService from "../services/project-service.js";
import * as taskService from "../services/task-service.js";
import * as teamService from "../services/team-service.js";

export function makeTeam(overrides?: { name?: string }): Team {
  return teamService.createTeam({
    name: overrides?.name ?? `Team ${nanoid(6)}`,
    description: "",
  });
}

export function makeEmployee(
  teamId: string,
  overrides?: Partial<Parameters<typeof employeeService.createEmployee>[0]>,
): Employee {
  return employeeService.createEmployee({
    teamId,
    name: `Employee ${nanoid(6)}`,
    role: "Developer",
    responsibilities: "",
    skills: [],
    systemPrompt: "",
    provider: "ollama",
    model: "test-model",
    temperature: 0.7,
    enabled: true,
    ...overrides,
  });
}

export function makeProject(teamId: string): Project {
  return projectService.createProject({
    teamId,
    name: `Project ${nanoid(6)}`,
    description: "",
  });
}

export function makeTask(
  projectId: string,
  overrides?: Partial<Parameters<typeof taskService.createTask>[0]>,
): Task {
  return taskService.createTask({
    projectId,
    title: `Task ${nanoid(6)}`,
    description: "",
    assignedEmployeeId: null,
    ...overrides,
  });
}
