import test from "node:test";
import assert from "node:assert/strict";
import { createAuditSchema } from "./auditRoutes.js";
import { createLeadSchema } from "./leadRoutes.js";

test("audit validation accepts a valid pending audit request", () => {
  const result = createAuditSchema.safeParse({
    websiteUrl: "https://example.com",
    device: "desktop",
  });

  assert.equal(result.success, true);
});

test("audit validation rejects an invalid website URL", () => {
  const result = createAuditSchema.safeParse({
    websiteUrl: "not-a-url",
    device: "desktop",
  });

  assert.equal(result.success, false);
});

test("lead validation normalizes a valid email", () => {
  const result = createLeadSchema.safeParse({
    name: "Alex Smith",
    email: "Alex@Example.COM",
    businessName: "Example Studio",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, "alex@example.com");
  }
});

test("lead validation rejects missing required fields", () => {
  const result = createLeadSchema.safeParse({
    email: "invalid",
  });

  assert.equal(result.success, false);
});
