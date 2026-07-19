import { describe, expect, it } from "vitest";
import type { Employee } from "@workforce/shared";
import { findManager, findReviewer, pickAssignee } from "./routing.js";

let counter = 0;
function employee(overrides: Partial<Employee>): Employee {
  counter += 1;
  return {
    id: `emp-${counter}`,
    teamId: "team-1",
    name: `Employee ${counter}`,
    role: "Developer",
    responsibilities: "",
    skills: [],
    systemPrompt: "",
    provider: "ollama",
    model: "test",
    temperature: 0.7,
    enabled: true,
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

describe("pickAssignee", () => {
  it("prefers skill matches over role matches", () => {
    const designer = employee({ role: "Designer", skills: ["figma", "wireframing"] });
    const developer = employee({ role: "Frontend Developer", skills: ["react"] });
    const picked = pickAssignee("Create figma wireframes for onboarding", [
      developer,
      designer,
    ]);
    expect(picked.id).toBe(designer.id);
  });

  it("matches on role words", () => {
    const backend = employee({ role: "Backend Developer" });
    const qa = employee({ role: "QA Engineer" });
    const picked = pickAssignee("Fix the backend pagination bug", [qa, backend]);
    expect(picked.id).toBe(backend.id);
  });

  it("falls back to the first non-manager when nothing matches", () => {
    const manager = employee({ role: "Project Manager" });
    const developer = employee({ role: "Developer" });
    const picked = pickAssignee("zzz qqq xyzzy", [manager, developer]);
    expect(picked.id).toBe(developer.id);
  });

  it("returns the only employee even if they are a manager", () => {
    const manager = employee({ role: "Project Manager" });
    expect(pickAssignee("anything", [manager]).id).toBe(manager.id);
  });
});

describe("team role detection", () => {
  it("finds managers and reviewers by role keywords", () => {
    const manager = employee({ role: "Engineering Lead" });
    const reviewer = employee({ role: "Security Reviewer" });
    const developer = employee({ role: "Developer" });
    const team = [developer, manager, reviewer];
    expect(findManager(team)?.id).toBe(manager.id);
    expect(findReviewer(team)?.id).toBe(reviewer.id);
  });

  it("returns undefined when no role matches", () => {
    const team = [employee({ role: "Developer" })];
    expect(findManager(team)).toBeUndefined();
    expect(findReviewer(team)).toBeUndefined();
  });
});
