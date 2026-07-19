import { Router } from "express";
import { createProjectSchema, updateProjectSchema } from "@workforce/shared";
import { sendData } from "../lib/api.js";
import * as projectService from "../services/project-service.js";
import * as taskService from "../services/task-service.js";

export const projectsRouter = Router();

projectsRouter.get("/", (_req, res) => {
  sendData(res, projectService.listProjects());
});

projectsRouter.post("/", (req, res) => {
  const input = createProjectSchema.parse(req.body);
  sendData(res, projectService.createProject(input), 201);
});

projectsRouter.get("/:id", (req, res) => {
  sendData(res, projectService.getProject(req.params.id));
});

projectsRouter.put("/:id", (req, res) => {
  const input = updateProjectSchema.parse(req.body);
  sendData(res, projectService.updateProject(req.params.id, input));
});

projectsRouter.delete("/:id", (req, res) => {
  projectService.deleteProject(req.params.id);
  sendData(res, { deleted: true });
});

projectsRouter.get("/:id/tasks", (req, res) => {
  projectService.getProject(req.params.id);
  sendData(res, taskService.listTasksByProject(req.params.id));
});
