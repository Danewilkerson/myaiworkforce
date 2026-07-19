import { Router } from "express";
import { createTaskSchema, updateTaskSchema } from "@workforce/shared";
import { sendData } from "../lib/api.js";
import * as taskService from "../services/task-service.js";

export const tasksRouter = Router();

tasksRouter.post("/", (req, res) => {
  const input = createTaskSchema.parse(req.body);
  sendData(res, taskService.createTask(input), 201);
});

tasksRouter.get("/:id", (req, res) => {
  sendData(res, taskService.getTask(req.params.id));
});

tasksRouter.put("/:id", (req, res) => {
  const input = updateTaskSchema.parse(req.body);
  sendData(res, taskService.updateTask(req.params.id, input));
});

tasksRouter.delete("/:id", (req, res) => {
  taskService.deleteTask(req.params.id);
  sendData(res, { deleted: true });
});

tasksRouter.get("/:id/messages", (req, res) => {
  sendData(res, taskService.listMessagesByTask(req.params.id));
});
