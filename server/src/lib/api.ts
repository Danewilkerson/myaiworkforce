import type { Response } from "express";
import type { ApiResponse } from "@workforce/shared";

/** Send a success envelope: { ok: true, data }. */
export function sendData<T>(res: Response, data: T, status = 200): void {
  const body: ApiResponse<T> = { ok: true, data };
  res.status(status).json(body);
}
