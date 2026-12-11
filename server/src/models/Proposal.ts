import mongoose, { Schema, type InferSchemaType } from "mongoose";

const selectedFindingSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 300 },
    category: { type: String, trim: true, maxlength: 60, default: "" },
    impact: { type: String, trim: true, maxlength: 40, default: "" },
    summary: { type: String, trim: true, maxlength: 600, default: "" },
  },
  { _id: false }
);

const serviceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 800, default: "" },
    estimatedCost: { type: Number, min: 0, max: 100_000_000, default: 0 },
  },
  { _id: false }
);

const proposalSchema = new Schema(
  {
    lead: { type: Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    audit: { type: Schema.Types.ObjectId, ref: "Audit", default: null },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    clientName: { type: String, trim: true, maxlength: 150, default: "" },
    businessName: { type: String, trim: true, maxlength: 150, default: "" },
    websiteUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    selectedFindings: { type: [selectedFindingSchema], default: [] },
    objectives: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
    services: { type: [serviceSchema], default: [] },
    deliverables: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
    timeline: { type: String, trim: true, maxlength: 500, default: "" },
    currency: { type: String, enum: ["USD", "EUR", "GBP", "PKR"], default: "USD" },
    assumptions: { type: String, trim: true, maxlength: 2000, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export type ProposalDocument = InferSchemaType<typeof proposalSchema>;
export const Proposal = mongoose.models.Proposal || mongoose.model("Proposal", proposalSchema);
