import { Router } from "express";
import {
  addNoteSchema,
  auditDetail,
  auditList,
  createTeamMemberSchema,
  idParamsSchema,
  leadAddNote,
  leadDelete,
  leadDetail,
  leadList,
  leadUpdate,
  stats,
  teamCreate,
  teamList,
  updateLeadSchema,
} from "../controllers/adminController.js";
import {
  createProposalSchema,
  proposalCreate,
  proposalDelete,
  proposalGet,
  proposalPdf,
  proposalUpdate,
  updateProposalSchema,
} from "../controllers/proposalController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";

export const adminRouter = Router();

// Every route below requires a signed-in team member. Admin-only routes add requireRole.
adminRouter.use(requireAuth, requireRole("admin", "staff"));

adminRouter.get("/stats", stats);

adminRouter.get("/audits", auditList);
adminRouter.get("/audits/:id", validateParams(idParamsSchema), auditDetail);

adminRouter.get("/leads", leadList);
adminRouter.get("/leads/:id", validateParams(idParamsSchema), leadDetail);
adminRouter.patch(
  "/leads/:id",
  validateParams(idParamsSchema),
  validateBody(updateLeadSchema),
  leadUpdate
);
adminRouter.post(
  "/leads/:id/notes",
  validateParams(idParamsSchema),
  validateBody(addNoteSchema),
  leadAddNote
);
adminRouter.delete("/leads/:id", requireRole("admin"), validateParams(idParamsSchema), leadDelete);
adminRouter.post(
  "/leads/:id/proposals",
  validateParams(idParamsSchema),
  validateBody(createProposalSchema),
  proposalCreate
);

adminRouter.get("/proposals/:id", validateParams(idParamsSchema), proposalGet);
adminRouter.put(
  "/proposals/:id",
  validateParams(idParamsSchema),
  validateBody(updateProposalSchema),
  proposalUpdate
);
adminRouter.delete("/proposals/:id", validateParams(idParamsSchema), proposalDelete);
adminRouter.get("/proposals/:id/pdf", validateParams(idParamsSchema), proposalPdf);

adminRouter.get("/team", teamList);
adminRouter.post("/team", requireRole("admin"), validateBody(createTeamMemberSchema), teamCreate);
