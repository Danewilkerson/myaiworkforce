import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Express 4 doesn't forward async rejections to error middleware — this does. */
export function asyncHandler(
  fn: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}
