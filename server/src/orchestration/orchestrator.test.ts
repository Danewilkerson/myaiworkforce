import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunEvent } from "@workforce/shared";
import { makeEmployee, makeProject, makeTask, makeTeam } from "../test/factories.js";
import * as taskService from "../services/task-service.js";
import { cancelRun, runTask } from "./orchestrator.js";

const streamMock = vi.fn();

vi.mock("../providers/registry.js", () => ({
  getProvider: () => ({
    id: "ollama",
    stream: (...args: unknown[]) => streamMock(...args),
  }),
}));

async function* fakeStream(text: string): AsyncIterable<string> {
  for (const word of text.split(" ")) {
    yield `${word} `;
  }
}

function collect(): { events: RunEvent[]; emit: (e: RunEvent) => void } {
  const events: RunEvent[] = [];
  return { events, emit: (e) => events.push(e) };
}

beforeEach(() => {
  streamMock.mockReset();
  streamMock.mockImplementation(() => fakeStream("hello from the model"));
});

describe("runTask", () => {
  it("runs plan, work, and review steps and completes the task", async () => {
    const team = makeTeam();
    makeEmployee(team.id, { name: "Alex", role: "Project Manager" });
    makeEmployee(team.id, { name: "Mike", role: "Frontend Developer", skills: ["react"] });
    makeEmployee(team.id, { name: "Emily", role: "QA Engineer" });
    const project = makeProject(team.id);
    const task = makeTask(project.id, { title: "Build the react page" });

    const { events, emit } = collect();
    await runTask(task.id, "please start", emit);

    const steps = events.filter((e) => e.type === "step");
    expect(steps.map((s) => s.kind)).toEqual(["plan", "work", "review"]);
    // Routed to Mike via the react skill match.
    expect(steps[1]!.employeeName).toBe("Mike");

    const done = events.at(-1)!;
    expect(done.type).toBe("done");
    expect(taskService.getTask(task.id).status).toBe("completed");

    const messages = taskService.listMessagesByTask(task.id);
    // 1 user instruction + 3 pipeline steps, in sequence order.
    expect(messages).toHaveLength(4);
    expect(messages.map((m) => m.sequence)).toEqual([0, 1, 2, 3]);
    expect(messages[0]!.role).toBe("user");
    expect(messages[1]!.metadata?.model).toBe("test-model");
  });

  it("skips plan and review for a single-employee team", async () => {
    const team = makeTeam();
    makeEmployee(team.id, { role: "Developer" });
    const project = makeProject(team.id);
    const task = makeTask(project.id);

    const { events, emit } = collect();
    await runTask(task.id, undefined, emit);

    expect(events.filter((e) => e.type === "step").map((s) => s.kind)).toEqual(["work"]);
  });

  it("respects an explicit assignment over routing", async () => {
    const team = makeTeam();
    makeEmployee(team.id, { name: "Skilled", skills: ["react"] });
    const chosen = makeEmployee(team.id, { name: "Chosen" });
    const project = makeProject(team.id);
    const task = makeTask(project.id, {
      title: "react work",
      assignedEmployeeId: chosen.id,
    });

    const { events, emit } = collect();
    await runTask(task.id, undefined, emit);

    const work = events.find((e) => e.type === "step" && e.kind === "work");
    expect(work && work.type === "step" && work.employeeName).toBe("Chosen");
  });

  it("fails the run and task when the provider errors", async () => {
    streamMock.mockImplementation(() => {
      throw new Error("model exploded");
    });
    const team = makeTeam();
    makeEmployee(team.id, { role: "Developer" });
    const project = makeProject(team.id);
    const task = makeTask(project.id);

    const { events, emit } = collect();
    await runTask(task.id, undefined, emit);

    const error = events.at(-1)!;
    expect(error.type).toBe("error");
    expect(error.type === "error" && error.message).toContain("model exploded");
    expect(taskService.getTask(task.id).status).toBe("failed");
  });

  it("restores the pre-run task status when a run is cancelled", async () => {
    const team = makeTeam();
    makeEmployee(team.id, { role: "Developer" });
    const project = makeProject(team.id);
    const task = makeTask(project.id);
    expect(task.status).toBe("pending");

    streamMock.mockImplementation(async function* (
      _chat: unknown,
      options: { signal: AbortSignal },
    ) {
      yield "first ";
      cancelRun(task.id);
      if (options.signal.aborted) throw new Error("aborted");
      yield "never";
    });

    const { events, emit } = collect();
    await runTask(task.id, undefined, emit);

    const done = events.at(-1)!;
    expect(done.type === "done" && done.run.status).toBe("cancelled");
    expect(taskService.getTask(task.id).status).toBe("pending");
  });

  it("rejects a team with no usable employees", async () => {
    const team = makeTeam();
    makeEmployee(team.id, { enabled: false });
    const project = makeProject(team.id);
    const task = makeTask(project.id);

    const { emit } = collect();
    await expect(runTask(task.id, undefined, emit)).rejects.toMatchObject({
      code: "NO_AVAILABLE_EMPLOYEES",
    });
  });
});
