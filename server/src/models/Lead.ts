import mongoose, { Schema, type InferSchemaType } from "mongoose";

const leadSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    businessName: { type: String, required: true, trim: true, maxlength: 150 },
    websiteUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    status: {
      type: String,
      enum: ["new", "contacted", "qualified", "converted", "closed"],
      default: "new",
      required: true,
    },
    notes: { type: String, trim: true, maxlength: 4000, default: "" },
    audit: { type: Schema.Types.ObjectId, ref: "Audit", default: null },
  },
  { timestamps: true }
);

export type LeadDocument = InferSchemaType<typeof leadSchema>;
export const Lead = mongoose.models.Lead || mongoose.model("Lead", leadSchema);
