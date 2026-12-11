import test from "node:test";
import assert from "node:assert/strict";
import { createLeadSchema } from "./leadRoutes.js";

const validAudit = "64b7f0f2a1b2c3d4e5f60718";

test("lead validation needs only an email and consent", () => {
  const result = createLeadSchema.safeParse({ email: "Alex@Example.COM", consent: true });

  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.email, "alex@example.com");
});

test("lead validation turns blank optional fields into undefined", () => {
  const result = createLeadSchema.safeParse({
    email: "alex@example.com",
    name: "  ",
    businessName: "",
    consent: true,
    audit: validAudit,
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.name, undefined);
    assert.equal(result.data.businessName, undefined);
  }
});

test("lead validation requires explicit consent", () => {
  assert.equal(createLeadSchema.safeParse({ email: "alex@example.com" }).success, false);
  assert.equal(createLeadSchema.safeParse({ email: "alex@example.com", consent: false }).success, false);
});

test("lead validation rejects an invalid email and a malformed audit id", () => {
  assert.equal(createLeadSchema.safeParse({ email: "nope", consent: true }).success, false);
  assert.equal(
    createLeadSchema.safeParse({ email: "a@b.co", consent: true, audit: "not-an-id" }).success,
    false
  );
});

test("the public lead form cannot set status, notes or assignment", () => {
  for (const field of [{ status: "won" }, { notes: "x" }, { assignedTo: validAudit }]) {
    const result = createLeadSchema.safeParse({ email: "a@b.co", consent: true, ...field });
    assert.equal(result.success, false, `unexpected field accepted: ${Object.keys(field)[0]}`);
  }
});
