import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";

// Must be set before the app (and its environment module) is imported.
const secret = "test-secret-that-is-at-least-32-characters-long";
process.env.JWT_SECRET = secret;

const { createApp } = await import("../app.js");
const { requireRole } = await import("../middleware/auth.js");
const { signToken, verifyToken } = await import("../services/authService.js");

let server: Server;
let baseUrl = "";

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

const adminRoutes: Array<[string, string]> = [
  ["GET", "/api/admin/stats"],
  ["GET", "/api/admin/audits"],
  ["GET", "/api/admin/audits/64b7f0f2a1b2c3d4e5f60718"],
  ["GET", "/api/admin/leads"],
  ["GET", "/api/admin/leads/64b7f0f2a1b2c3d4e5f60718"],
  ["PATCH", "/api/admin/leads/64b7f0f2a1b2c3d4e5f60718"],
  ["POST", "/api/admin/leads/64b7f0f2a1b2c3d4e5f60718/notes"],
  ["DELETE", "/api/admin/leads/64b7f0f2a1b2c3d4e5f60718"],
  ["POST", "/api/admin/leads/64b7f0f2a1b2c3d4e5f60718/proposals"],
  ["GET", "/api/admin/proposals/64b7f0f2a1b2c3d4e5f60718"],
  ["PUT", "/api/admin/proposals/64b7f0f2a1b2c3d4e5f60718"],
  ["DELETE", "/api/admin/proposals/64b7f0f2a1b2c3d4e5f60718"],
  ["GET", "/api/admin/proposals/64b7f0f2a1b2c3d4e5f60718/pdf"],
  ["GET", "/api/admin/team"],
  ["POST", "/api/admin/team"],
  ["GET", "/api/auth/me"],
];

test("every admin endpoint rejects requests without a token", async () => {
  for (const [method, path] of adminRoutes) {
    const response = await fetch(`${baseUrl}${path}`, { method });
    assert.equal(response.status, 401, `${method} ${path}`);
    const body = (await response.json()) as { code: string };
    assert.equal(body.code, "UNAUTHENTICATED");
  }
});

test("admin endpoints reject tokens with a bad signature or expired lifetime", async () => {
  const forged = jwt.sign({ sub: "64b7f0f2a1b2c3d4e5f60718", role: "admin" }, "a-different-secret-of-sufficient-length");
  const expired = jwt.sign({ sub: "64b7f0f2a1b2c3d4e5f60718", role: "admin" }, secret, { expiresIn: -10 });
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sub":"x","role":"admin"}').toString("base64url")}.`;

  for (const token of [forged, expired, unsigned, "garbage"]) {
    const response = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 401);
  }
});

test("login validates its body before touching the database", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "not-an-email" }),
  });
  assert.equal(response.status, 400);
});

test("public lead endpoint rejects privileged fields before touching the database", async () => {
  const response = await fetch(`${baseUrl}/api/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "a@b.co", consent: true, status: "won" }),
  });
  assert.equal(response.status, 400);
});

test("signed tokens round-trip and tampering is rejected", () => {
  const token = signToken({ id: "64b7f0f2a1b2c3d4e5f60718", name: "A", email: "a@b.co", role: "staff" });
  assert.deepEqual(verifyToken(token), { sub: "64b7f0f2a1b2c3d4e5f60718", role: "staff" });

  const [header, , signature] = token.split(".");
  const payload = Buffer.from(JSON.stringify({ sub: "64b7f0f2a1b2c3d4e5f60718", role: "admin" })).toString("base64url");
  assert.equal(verifyToken(`${header}.${payload}.${signature}`), null);
});

test("requireRole allows listed roles only", () => {
  const run = (role: "admin" | "staff" | undefined) => {
    let outcome: unknown = "not-called";
    const request = { user: role ? { id: "1", name: "n", email: "e", role } : undefined } as Request;
    requireRole("admin")(request, {} as Response, ((error?: unknown) => {
      outcome = error ?? "allowed";
    }) as NextFunction);
    return outcome;
  };

  assert.equal(run("admin"), "allowed");
  assert.notEqual(run("staff"), "allowed");
  assert.notEqual(run(undefined), "allowed");
  assert.equal((run("staff") as { statusCode: number }).statusCode, 403);
});
