import type { Response } from "express";

export function successResponse(
  res: Response,
  statusCode: number,
  message: string,
  data?: unknown
): void {
  res.status(statusCode).json({
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
  });
}
