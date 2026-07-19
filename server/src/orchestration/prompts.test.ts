import { describe, expect, it } from "vitest";
import type { Employee, Project, Task, Team } from "@workforce/shared";
import { buildStepMessages, type RunContext } from "./prompts.js";

const team: Team = {
  id: "team-1",
  name: "Web Team",
  description: "",
  createdAt: "",
  updatedAt: "",
};

const project: Project = {
  id: "proj-1",
  teamId: "team-1",
  name: "Landing Page",
  description: "Marketing site",
  status: "active",
  createdAt: "",
  updatedAt: "",
};

const task: Task = {
  id: "task-1",
  projectId: "proj-1",
  title: "Write hero copy",
  description: "Short and punchy",
  status: "pending",
  assignedEmployeeId: null,
  createdAt: "",
  updatedAt: "",
};

function employee(id: string, name: string, role: string): Employee {
  return {
    id,
    teamId: "team-1",
    name,
    role,
    responsibilities: "",
    skills: [],
    systemPrompt: "",
    provider: "ollama",
    model: "test",
    temperature: 0.7,
    enabled: true,
    createdAt: "",
    updatedAt: "",
  };
}

const mike = employee("emp-mike", "Mike", "Frontend Developer");
const alex = employee("emp-alex", "Alex", "Project Manager");
const ctx: RunContext = { team, project, task, employees: [mike, alex] };

describe("buildStepMessages", () => {
  it("starts with the employee persona and the task brief", () => {
    const chat = buildStepMessages(mike, "work", ctx, []);
    expect(chat[0]!.role).toBe("system");
    expect(chat[0]!.content).toContain("You are Mike, Frontend Developer");
    expect(chat[0]!.content).toContain("Alex (Project Manager)");
    expect(chat[1]!.role).toBe("user");
    expect(chat[1]!.content).toContain("Write hero copy");
  });

  it("keeps own messages as assistant turns and labels teammates", () => {
    const history = [
      { role: "assistant" as const, content: "Here is the plan", employeeId: "emp-alex", employeeName: "Alex" },
      { role: "assistant" as const, content: "First draft", employeeId: "emp-mike", employeeName: "Mike" },
      { role: "user" as const, content: "Make it shorter", employeeId: null },
    ];
    const chat = buildStepMessages(mike, "work", ctx, history);
    const middle = chat.slice(2, -1);
    expect(middle[0]).toEqual({ role: "user", content: "[Alex]: Here is the plan" });
    expect(middle[1]).toEqual({ role: "assistant", content: "First draft" });
    expect(middle[2]).toEqual({ role: "user", content: "Make it shorter" });
  });

  it("ends with the step instruction", () => {
    const plan = buildStepMessages(alex, "plan", ctx, []);
    expect(plan.at(-1)!.content).toMatch(/plan/i);
    const review = buildStepMessages(alex, "review", ctx, []);
    expect(review.at(-1)!.content).toMatch(/review/i);
  });
});
