import mongoose, { Schema, type InferSchemaType } from "mongoose";

export const userRoles = ["admin", "staff"] as const;
export type UserRole = (typeof userRoles)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: userRoles,
      default: "staff",
      required: true,
    },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof userSchema>;
export const User = mongoose.models.User || mongoose.model("User", userSchema);
