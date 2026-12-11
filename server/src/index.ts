import { environment, isProduction } from "./config/environment.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { createApp } from "./app.js";
import { bootstrapAdminUser, isAuthConfigured } from "./services/authService.js";

const app = createApp();

export async function startServer(): Promise<void> {
  const connected = await connectDatabase();

  if (!isAuthConfigured()) {
    const message = "JWT_SECRET is missing or shorter than 32 characters. Admin sign-in is disabled.";
    if (isProduction) {
      console.error(message);
      process.exit(1);
    }
    console.warn(message);
  } else if (connected) {
    try {
      await bootstrapAdminUser();
    } catch {
      console.error("Could not create the initial admin account.");
    }
  }

  app.listen(environment.port, () => {
    console.log(`NEXORA AI server running on port ${environment.port}`);
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}`);
  await disconnectDatabase();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

void startServer();
