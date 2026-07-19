import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { makeEmployee, makeProject, makeTask, makeTeam } from "../test/factories.js";

const app = createApp();

describe("API envelope", () => {
  it("returns ok:true with data for health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe("ok");
  });

  it("returns a consistent error envelope for unknown routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("teams", () => {
  it("creates, reads, updates, and deletes a team", async () => {
    const created = await request(app)
      .post("/api/teams")
      .send({ name: "Alpha", description: "First team" });
    expect(created.status).toBe(201);
    const id = created.body.data.id as string;

    const updated = await request(app).put(`/api/teams/${id}`).send({ name: "Beta" });
    expect(updated.body.data.name).toBe("Beta");
    // Partial update must not wipe omitted fields.
    expect(updated.body.data.description).toBe("First team");

    const deleted = await request(app).delete(`/api/teams/${id}`);
    expect(deleted.body.data.deleted).toBe(true);

    const gone = await request(app).get(`/api/teams/${id}`);
    expect(gone.status).toBe(404);
  });

  it("rejects invalid input with a validation error", async () => {
    const res = await request(app).post("/api/teams").send({ name: "" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("cascades team deletion to employees, projects, and tasks", async () => {
    const team = makeTeam();
    const employee = makeEmployee(team.id);
    const project = makeProject(team.id);
    const task = makeTask(project.id, { assignedEmployeeId: employee.id });

    await request(app).delete(`/api/teams/${team.id}`).expect(200);

    expect((await request(app).get(`/api/employees/${employee.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/projects/${project.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/tasks/${task.id}`)).status).toBe(404);
  });
});

describe("tasks", () => {
  it("keeps omitted fields intact on partial update", async () => {
    const team = makeTeam();
    const project = makeProject(team.id);
    const task = makeTask(project.id, { description: "keep me" });

    const res = await request(app)
      .put(`/api/tasks/${task.id}`)
      .send({ status: "in_progress" });
    expect(res.body.data.status).toBe("in_progress");
    expect(res.body.data.description).toBe("keep me");
  });

  it("rejects assignment to a nonexistent employee", async () => {
    const team = makeTeam();
    const project = makeProject(team.id);
    const task = makeTask(project.id);

    const res = await request(app)
      .put(`/api/tasks/${task.id}`)
      .send({ assignedEmployeeId: "ghost" });
    expect(res.status).toBe(404);
  });

  it("unassigns tasks when the employee is deleted", async () => {
    const team = makeTeam();
    const employee = makeEmployee(team.id);
    const project = makeProject(team.id);
    const task = makeTask(project.id, { assignedEmployeeId: employee.id });

    await request(app).delete(`/api/employees/${employee.id}`).expect(200);

    const res = await request(app).get(`/api/tasks/${task.id}`);
    expect(res.body.data.assignedEmployeeId).toBeNull();
  });
});

describe("provider API keys", () => {
  it("stores a key, exposes only a hint, and removes it", async () => {
    const saved = await request(app)
      .put("/api/providers/deepseek/key")
      .send({ apiKey: "sk-test-abcd1234" });
    expect(saved.body.data.configured).toBe(true);
    expect(saved.body.data.keyHint).toBe("••••1234");
    expect(JSON.stringify(saved.body)).not.toContain("sk-test-abcd1234");

    const list = await request(app).get("/api/providers");
    expect(JSON.stringify(list.body)).not.toContain("sk-test-abcd1234");

    const removed = await request(app)
      .put("/api/providers/deepseek/key")
      .send({ apiKey: "" });
    expect(removed.body.data.configured).toBe(false);
  });

  it("rejects keys for local providers", async () => {
    const res = await request(app)
      .put("/api/providers/ollama/key")
      .send({ apiKey: "x" });
    expect(res.status).toBe(400);
  });

  it("reports unconfigured cloud providers as unavailable", async () => {
    const res = await request(app).get("/api/providers/anthropic/health");
    expect(res.body.data.ok).toBe(false);
    expect(res.body.data.message).toMatch(/not configured/i);
  });
});

describe("settings", () => {
  it("updates and persists the Ollama base URL", async () => {
    const res = await request(app)
      .put("/api/settings")
      .send({ ollamaBaseUrl: "http://localhost:9999" });
    expect(res.body.data.ollamaBaseUrl).toBe("http://localhost:9999");

    const roundTrip = await request(app).get("/api/settings");
    expect(roundTrip.body.data.ollamaBaseUrl).toBe("http://localhost:9999");
  });

  it("rejects a malformed URL", async () => {
    const res = await request(app).put("/api/settings").send({ ollamaBaseUrl: "nope" });
    expect(res.status).toBe(400);
  });
});
