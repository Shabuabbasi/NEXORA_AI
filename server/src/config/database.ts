import mongoose from "mongoose";
import { environment } from "./environment.js";

export async function connectDatabase(): Promise<void> {
  if (!environment.mongoUri) {
    console.warn("MongoDB is not configured. Set MONGODB_URI to enable database features.");
    return;
  }

  try {
    await mongoose.connect(environment.mongoUri);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed");
    if (error instanceof Error) {
      console.error(error.message);
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
