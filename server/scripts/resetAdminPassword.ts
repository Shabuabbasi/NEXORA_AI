/**
 * Sets the password of the admin account named by ADMIN_EMAIL to ADMIN_PASSWORD (creating it if missing).
 * Needed because start-up never overwrites an existing user's password.
 *
 * Usage (from the server folder, with server/.env or real environment variables set):
 *   npx tsx scripts/resetAdminPassword.ts
 */
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { environment } from "../src/config/environment.js";
import { hashPassword, minSeedAdminPasswordLength } from "../src/services/authService.js";
import { User } from "../src/models/User.js";

async function main(): Promise<void> {
  const { adminEmail, adminPassword, adminName } = environment;
  if (!adminEmail || !adminPassword) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD first.");
  }
  if (adminPassword.length < minSeedAdminPasswordLength) {
    throw new Error(`ADMIN_PASSWORD must be at least ${minSeedAdminPasswordLength} characters.`);
  }
  if (!(await connectDatabase())) {
    throw new Error("Could not connect to the database.");
  }

  const passwordHash = await hashPassword(adminPassword);
  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = "admin";
    existing.active = true;
    await existing.save();
    console.log(`Password reset for ${adminEmail}`);
  } else {
    await User.create({ name: adminName, email: adminEmail, passwordHash, role: "admin" });
    console.log(`Admin account created for ${adminEmail}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Reset failed.");
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
