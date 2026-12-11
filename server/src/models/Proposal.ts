import mongoose, { Schema, type InferSchemaType } from "mongoose";

const proposalSchema = new Schema(
  {
    lead: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    audit: { type: Schema.Types.ObjectId, ref: "Audit", default: null },
    objectives: { type: [String], default: [] },
    services: { type: [String], default: [] },
    deliverables: { type: [String], default: [] },
    timeline: { type: String, trim: true, maxlength: 500, default: "" },
    estimatedBudget: { type: Number, min: 0, default: null },
  },
  { timestamps: true }
);

export type ProposalDocument = InferSchemaType<typeof proposalSchema>;
export const Proposal = mongoose.models.Proposal || mongoose.model("Proposal", proposalSchema);
