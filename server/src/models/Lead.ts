import mongoose, { Schema, type InferSchemaType } from "mongoose";

export const leadStatuses = ["new", "contacted", "proposal_sent", "won", "closed"] as const;
export type LeadStatus = (typeof leadStatuses)[number];

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  proposal_sent: "Proposal Sent",
  won: "Won",
  closed: "Closed",
};

const noteSchema = new Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const leadSchema = new Schema(
  {
    // Only the email is required for a follow-up; everything else is optional.
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    name: { type: String, trim: true, maxlength: 100, default: "" },
    businessName: { type: String, trim: true, maxlength: 150, default: "" },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    websiteUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    audit: { type: Schema.Types.ObjectId, ref: "Audit", default: null, index: true },
    status: {
      type: String,
      enum: leadStatuses,
      default: "new",
      required: true,
      index: true,
    },
    notes: { type: [noteSchema], default: [] },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    consentAt: { type: Date, required: true },
  },
  { timestamps: true }
);

leadSchema.index({ createdAt: -1 });

export type LeadDocument = InferSchemaType<typeof leadSchema>;
export const Lead = mongoose.models.Lead || mongoose.model("Lead", leadSchema);
