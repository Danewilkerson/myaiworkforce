import { Router } from "express";
import { createTeamSchema, updateTeamSchema } from "@workforce/shared";
import { sendData } from "../lib/api.js";
import * as teamService from "../services/team-service.js";
import * as employeeService from "../services/employee-service.js";

export const teamsRouter = Router();

teamsRouter.get("/", (_req, res) => {
  sendData(res, teamService.listTeams());
});

teamsRouter.post("/", (req, res) => {
  const input = createTeamSchema.parse(req.body);
  sendData(res, teamService.createTeam(input), 201);
});

teamsRouter.get("/:id", (req, res) => {
  sendData(res, teamService.getTeam(req.params.id));
});

teamsRouter.put("/:id", (req, res) => {
  const input = updateTeamSchema.parse(req.body);
  sendData(res, teamService.updateTeam(req.params.id, input));
});

teamsRouter.delete("/:id", (req, res) => {
  teamService.deleteTeam(req.params.id);
  sendData(res, { deleted: true });
});

teamsRouter.get("/:id/employees", (req, res) => {
  teamService.getTeam(req.params.id);
  sendData(res, employeeService.listEmployeesByTeam(req.params.id));
});
