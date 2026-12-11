import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/AppError.js";

export function validateBody(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(
        new AppError(
          400,
          "Request validation failed",
          "VALIDATION_ERROR",
          result.error.issues
        )
      );
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateParams(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      next(
        new AppError(
          400,
          "Request parameters are invalid",
          "VALIDATION_ERROR",
          result.error.issues
        )
      );
      return;
    }

    Object.assign(req.params, result.data);
    next();
  };
}
