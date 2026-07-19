/**
 * Standard envelope for every JSON API response.
 * Success: { ok: true, data }  Failure: { ok: false, error }
 */
export type ApiSuccess<T> = { ok: true; data: T };

export type ApiError = {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

/** GET /api/health */
export interface HealthStatus {
  status: "ok";
  timestamp: string;
}

/** GET /api/stats */
export interface WorkforceStats {
  teams: number;
  employees: number;
  projects: number;
}
