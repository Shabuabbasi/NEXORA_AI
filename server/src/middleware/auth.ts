import type { NextFunction, Request, Response } from "express";
import { findSessionUser, verifyToken, type SessionUser } from "../services/authService.js";
import type { UserRole } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: SessionUser;
  }
}

function readBearerToken(req: Request): string | null {
  const header = req.header("authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

/** Requires a valid JWT and re-checks the account in the database on every request. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = readBearerToken(req);
    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      throw new AppError(401, "Please sign in to continue.", "UNAUTHENTICATED");
    }

    const user = await findSessionUser(payload.sub);
    if (!user) {
      throw new AppError(401, "Please sign in to continue.", "UNAUTHENTICATED");
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Must run after requireAuth. Role is taken from the database, never from the token. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new AppError(403, "You do not have permission to do that.", "FORBIDDEN"));
      return;
    }
    next();
  };
}
