import mongoose, { Schema, type InferSchemaType } from "mongoose";

const metricSchema = new Schema(
  {
    value: { type: Number, default: null },
    displayValue: { type: String, default: null },
    available: { type: Boolean, required: true, default: false },
  },
  { _id: false }
);

const findingSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    displayValue: { type: String, default: null },
    category: { type: String, default: null },
    score: { type: Number, default: null },
    severity: { type: String, default: null },
    opportunitySavings: {
      milliseconds: { type: Number, default: null },
      bytes: { type: Number, default: null },
    },
  },
  { _id: false }
);

const recommendationSchema = new Schema(
  {
    priority: { type: String, enum: ["High", "Medium", "Low"], required: true },
    title: { type: String, required: true },
    action: { type: String, required: true },
    businessReason: { type: String, required: true },
    relatedFindings: { type: [String], required: true },
  },
  { _id: false }
);

const auditSchema = new Schema(
  {
    websiteUrl: { type: String, required: true, trim: true, maxlength: 2048 },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed", "failed"],
      default: "pending",
      required: true,
    },
    device: {
      type: String,
      enum: ["desktop", "mobile"],
      required: true,
    },
    scores: {
      type: Map,
      of: { type: Number, default: null },
      default: {},
    },
    metrics: {
      type: Map,
      of: metricSchema,
      default: {},
    },
    findings: { type: [findingSchema], default: [] },
    recommendationsStatus: {
      type: String,
      enum: ["not_requested", "completed", "failed"],
      default: "not_requested",
      required: true,
    },
    aiSummary: { type: String, default: null },
    recommendations: { type: [recommendationSchema], default: [] },
    recommendationsGeneratedAt: { type: Date, default: null },
    recommendationsModel: { type: String, default: null },
    recommendationsFailureCode: {
      type: String,
      enum: [
        "AI_NOT_CONFIGURED",
        "AI_TIMEOUT",
        "AI_RATE_LIMITED",
        "AI_INVALID_RESPONSE",
        "AI_UNAVAILABLE",
      ],
      default: null,
    },
    failureCode: { type: String, default: null },
    failureReason: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export type AuditDocument = InferSchemaType<typeof auditSchema>;
export const Audit = mongoose.models.Audit || mongoose.model("Audit", auditSchema);
