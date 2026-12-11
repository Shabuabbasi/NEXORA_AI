import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { Audit } from "../models/Audit.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { auditRouter } from "./auditRoutes.js";

const completedId = "64b000000000000000000001";
const incompleteId = "64b000000000000000000002";

function makeAudit(id: string, status: string) {
  return Audit.hydrate({
    _id: id,
    websiteUrl: "https://example.com/path",
    status,
    device: "mobile",
    createdAt: new Date("2026-12-12T12:00:00.000Z"),
    scores: { performance: 80, accessibility: 90, "best-practices": 95, seo: 85 },
    metrics: {},
    findings: [],
  });
}

test("serves a completed audit PDF and rejects incomplete audits", async () => {
  const audits = new Map([
    [completedId, makeAudit(completedId, "completed")],
    [incompleteId, makeAudit(incompleteId, "pending")],
  ]);
  const originalFindById = Object.getOwnPropertyDescriptor(Audit, "findById");
  Object.defineProperty(Audit, "findById", {
    configurable: true,
    writable: true,
    value: async (id: string) => audits.get(id) ?? null,
  });

  const app = express();
  app.use("/api/audits", auditRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("The test HTTP server did not start on a TCP port");
    }
    const baseUrl = `http://127.0.0.1:${address.port}/api/audits`;

    const completedResponse = await fetch(`${baseUrl}/${completedId}/report.pdf`, {
      headers: { Connection: "close" },
    });
    assert.equal(completedResponse.status, 200);
    assert.equal(completedResponse.headers.get("content-type"), "application/pdf");
    assert.equal(
      completedResponse.headers.get("content-disposition"),
      'attachment; filename="nexora-audit-example.com-2026-12-12.pdf"'
    );
    const pdf = Buffer.from(await completedResponse.arrayBuffer());
    assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");

    const incompleteResponse = await fetch(`${baseUrl}/${incompleteId}/report.pdf`, {
      headers: { Connection: "close" },
    });
    assert.equal(incompleteResponse.status, 409);
    assert.deepEqual(await incompleteResponse.json(), {
      success: false,
      message: "A PDF report is available only for completed audits",
      code: "AUDIT_NOT_COMPLETED",
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    if (originalFindById) Object.defineProperty(Audit, "findById", originalFindById);
    else Reflect.deleteProperty(Audit, "findById");
  }
});
