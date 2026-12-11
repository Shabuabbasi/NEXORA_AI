import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { environment } from "../config/environment.js";
import { User, type UserRole } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

const bcryptRounds = 12;
const minJwtSecretLength = 32;
// Seed-admin password minimum (set by the operator via environment). Team members created
// through the admin API still need 12+ characters. Use a strong value on any public deployment.
export const minSeedAdminPasswordLength = 8;
// A real bcrypt hash of a random value; compared against when the email is unknown so
// the response time does not reveal which emails exist.
const dummyHash = bcrypt.hashSync("nexora-timing-equalizer", 10);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

interface TokenPayload {
  sub: string;
  role: UserRole;
}

export function isAuthConfigured(): boolean {
  return Boolean(environment.jwtSecret && environment.jwtSecret.length >= minJwtSecretLength);
}

function getSecret(): string {
  if (!environment.jwtSecret || environment.jwtSecret.length < minJwtSecretLength) {
    throw new AppError(503, "Admin sign-in is not available right now.", "AUTH_NOT_CONFIGURED");
  }
  return environment.jwtSecret;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, bcryptRounds);
}

export function signToken(user: SessionUser): string {
  const options: SignOptions = {
    expiresIn: environment.jwtExpiresIn as SignOptions["expiresIn"],
    algorithm: "HS256",
  };
  return jwt.sign({ sub: user.id, role: user.role } satisfies TokenPayload, getSecret(), options);
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const payload = jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
    if (
      typeof payload === "object" &&
      typeof payload.sub === "string" &&
      (payload.role === "admin" || payload.role === "staff")
    ) {
      return { sub: payload.sub, role: payload.role };
    }
    return null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    return null;
  }
}

export function toSessionUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: UserRole;
}): SessionUser {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function authenticate(
  email: string,
  password: string
): Promise<{ token: string; user: SessionUser }> {
  getSecret();
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);

  if (!user || !user.active || !passwordMatches) {
    throw new AppError(401, "Incorrect email or password.", "INVALID_CREDENTIALS");
  }

  const sessionUser = toSessionUser(user);
  return { token: signToken(sessionUser), user: sessionUser };
}

export async function findSessionUser(userId: string): Promise<SessionUser | null> {
  const user = await User.findById(userId);
  if (!user || !user.active) return null;
  return toSessionUser(user);
}

/**
 * Creates the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD when it does not
 * exist yet. Existing accounts are never modified, so rotating the env password later
 * does not silently overwrite a password changed elsewhere.
 */
export async function bootstrapAdminUser(): Promise<void> {
  const { adminEmail, adminPassword, adminName } = environment;
  if (!adminEmail || !adminPassword) return;
  if (adminPassword.length < minSeedAdminPasswordLength) {
    console.warn(
      `ADMIN_PASSWORD must be at least ${minSeedAdminPasswordLength} characters. Admin account was not created.`
    );
    return;
  }

  const existing = await User.exists({ email: adminEmail });
  if (existing) return;

  await User.create({
    name: adminName,
    email: adminEmail,
    passwordHash: await hashPassword(adminPassword),
    role: "admin",
  });
  console.log(`Admin account created for ${adminEmail}`);
}
