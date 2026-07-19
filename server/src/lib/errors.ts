/**
 * Application error with an HTTP status and a stable machine-readable code.
 * Throw these from routes/services; the error middleware turns them into
 * consistent ApiError JSON responses.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static notFound(resource: string, id: string): AppError {
    return new AppError(404, "NOT_FOUND", `${resource} '${id}' not found`);
  }

  static badRequest(message: string, details?: unknown): AppError {
    return new AppError(400, "BAD_REQUEST", message, details);
  }
}
