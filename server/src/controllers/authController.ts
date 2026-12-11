import type { Request, Response } from "express";
import { authenticate } from "../services/authService.js";
import { successResponse } from "../utils/responses.js";

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };
  const session = await authenticate(email, password);
  successResponse(res, 200, "Signed in", session);
}

export function currentUser(req: Request, res: Response): void {
  successResponse(res, 200, "Session valid", { user: req.user });
}
