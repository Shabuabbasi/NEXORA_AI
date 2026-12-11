import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
});

export const environment = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: process.env.PORT || "5000",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  mongoUri: process.env.MONGODB_URI,
  pageSpeedApiKey: process.env.PAGESPEED_API_KEY,
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL?.trim(),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD,
  adminName: process.env.ADMIN_NAME?.trim() || "NEXORA Admin",
  trustProxy: process.env.TRUST_PROXY === "true",
};

export const isProduction = environment.nodeEnv === "production";
