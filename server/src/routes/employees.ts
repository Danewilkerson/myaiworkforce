import { Router } from "express";
import { createEmployeeSchema, updateEmployeeSchema } from "@workforce/shared";
import { sendData } from "../lib/api.js";
import * as employeeService from "../services/employee-service.js";

export const employeesRouter = Router();

employeesRouter.post("/", (req, res) => {
  const input = createEmployeeSchema.parse(req.body);
  sendData(res, employeeService.createEmployee(input), 201);
});

employeesRouter.get("/:id", (req, res) => {
  sendData(res, employeeService.getEmployee(req.params.id));
});

employeesRouter.put("/:id", (req, res) => {
  const input = updateEmployeeSchema.parse(req.body);
  sendData(res, employeeService.updateEmployee(req.params.id, input));
});

employeesRouter.delete("/:id", (req, res) => {
  employeeService.deleteEmployee(req.params.id);
  sendData(res, { deleted: true });
});
