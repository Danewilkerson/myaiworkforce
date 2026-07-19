import { Router, type Response } from "express";
import { startRunSchema, type RunEvent } from "@workforce/shared";
import { AppError } from "../lib/errors.js";
import { sendData } from "../lib/api.js";
import { asyncHandler } from "../lib/async-handler.js";
import {
  cancelRun,
  isTaskRunning,
  runTask,
} from "../orchestration/orchestrator.js";
import * as runService from "../services/run-service.js";
import * as taskService from "../services/task-service.js";

export const runsRouter = Router();

function writeEvent(res: Response, event: RunEvent): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

/**
 * Start an orchestration run and stream RunEvents back as server-sent
 * events over the POST response. Closing the connection cancels the run.
 */
runsRouter.post(
  "/:id/runs",
  asyncHandler(async (req, res) => {
    const taskId = req.params.id ?? "";
    taskService.getTask(taskId);
    if (isTaskRunning(taskId)) {
      throw new AppError(409, "RUN_IN_PROGRESS", "This task already has a run in progress");
    }
    const { instruction } = startRunSchema.parse(req.body ?? {});

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.flushHeaders();

    // req 'close' fires once the body is read (Node >= 16); the response
    // stream closing before we end it is what signals a client disconnect.
    res.on("close", () => {
      if (!res.writableEnded) cancelRun(taskId);
    });

    try {
      await runTask(taskId, instruction, (event) => writeEvent(res, event));
    } catch (error) {
      // Failures after headers are sent can't use the JSON error middleware.
      writeEvent(res, {
        type: "error",
        code: error instanceof AppError ? error.code : "RUN_FAILED",
        message: error instanceof Error ? error.message : "Run failed",
      });
    } finally {
      res.end();
    }
  }),
);

runsRouter.get("/:id/runs", (req, res) => {
  const taskId = req.params.id ?? "";
  taskService.getTask(taskId);
  sendData(res, runService.listRunsByTask(taskId));
});

runsRouter.post("/:id/runs/cancel", (req, res) => {
  const taskId = req.params.id ?? "";
  taskService.getTask(taskId);
  sendData(res, { cancelled: cancelRun(taskId) });
});
