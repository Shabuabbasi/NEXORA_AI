import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { createLeadHandler } from "../controllers/leadController.js";
import { validateBody } from "../middleware/validate.js";

const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Audit id must be a 24-character hexadecimal value");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

/**
 * Public follow-up request. Strict on purpose: status, notes and assignment can only be
 * changed through the authenticated admin API. Only an email is required.
 */
export const createLeadSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    name: optionalText(100),
    businessName: optionalText(150),
    message: optionalText(1000),
    audit: objectIdSchema.optional(),
    consent: z.literal(true, { error: "Consent is required to request a follow-up" }),
  })
  .strict();

const leadRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later.",
      code: "LEAD_RATE_LIMITED",
    });
  },
});

export const leadRouter = Router();

leadRouter.post("/", leadRateLimit, validateBody(createLeadSchema), createLeadHandler);
