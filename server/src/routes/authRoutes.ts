import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { currentUser, login } from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

// Slows down password guessing; successful logins are not counted.
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many sign-in attempts. Please try again in a few minutes.",
      code: "LOGIN_RATE_LIMITED",
    });
  },
});

export const authRouter = Router();

authRouter.post("/login", loginRateLimit, validateBody(loginSchema), login);
authRouter.get("/me", requireAuth, currentUser);
