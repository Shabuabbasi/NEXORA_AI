import { Router } from "express";
import { z } from "zod";
import { createLeadHandler } from "../controllers/leadController.js";
import { validateBody } from "../middleware/validate.js";

const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Audit id must be a 24-character hexadecimal value");

export const createLeadSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  businessName: z.string().trim().min(2).max(150),
  websiteUrl: z.string().trim().url().max(2048).optional(),
  status: z.enum(["new", "contacted", "qualified", "converted", "closed"]).optional(),
  notes: z.string().trim().max(4000).optional(),
  audit: objectIdSchema.optional(),
});

export const leadRouter = Router();

leadRouter.post("/", validateBody(createLeadSchema), createLeadHandler);
