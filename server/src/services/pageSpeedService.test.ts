import test from "node:test";
import assert from "node:assert/strict";
import {
  PageSpeedError,
  pageSpeedErrorFromStatus,
  parsePageSpeedResponse,
  runPageSpeedAudit,
} from "./pageSpeedService.js";

const lighthouseFixture = {
  lighthouseResult: {
    categories: {
      performance: { score: 0.9, auditRefs: [{ id: "unused-css", weight: 1 }] },
      accessibility: { score: 0.8, auditRefs: [] },
      "best-practices": { score: 1, auditRefs: [] },
      seo: { score: null, auditRefs: [] },
    },
    audits: {
      "first-contentful-paint": { numericValue: 1200, displayValue: "1.2 s" },
      "largest-contentful-paint": { numericValue: 2400, displayValue: "2.4 s" },
      "speed-index": { numericValue: 1800, displayValue: "1.8 s" },
      "total-blocking-time": { numericValue: 100, displayValue: "100 ms" },
      "cumulative-layout-shift": { numericValue: 0.05, displayValue: "0.05" },
      "unused-css": {
        title: "Reduce unused CSS",
        description: "Remove unused styles.",
        displayValue: "Potential savings of 1 KiB",
        score: 0.5,
        scoreDisplayMode: "numeric",
        details: { overallSavingsMs: 120, overallSavingsBytes: 1024 },
      },
      "manual-audit": {
        title: "Manual review",
        description: "Review this manually.",
        score: null,
        scoreDisplayMode: "manual",
      },
    },
  },
};

test("parses category scores, core metrics, and failed audits with savings", () => {
  const parsed = parsePageSpeedResponse(lighthouseFixture);

  assert.deepEqual(parsed.scores, {
    performance: 90,
    accessibility: 80,
    "best-practices": 100,
    seo: null,
  });
  assert.deepEqual(parsed.metrics.firstContentfulPaint, {
    value: 1200,
    displayValue: "1.2 s",
    available: true,
  });
  assert.deepEqual(parsed.metrics.cumulativeLayoutShift, {
    value: 0.05,
    displayValue: "0.05",
    available: true,
  });
  assert.equal(parsed.findings.length, 1);
  assert.equal(parsed.findings[0].category, "performance");
  assert.deepEqual(parsed.findings[0].opportunitySavings, {
    milliseconds: 120,
    bytes: 1024,
  });
});

test("preserves metrics unavailable from Lighthouse as null", () => {
  const parsed = parsePageSpeedResponse({
    lighthouseResult: { categories: {}, audits: {} },
  });

  assert.deepEqual(parsed.metrics.largestContentfulPaint, {
    value: null,
    displayValue: null,
    available: false,
  });
  assert.equal(parsed.scores.performance, null);
});

test("maps PageSpeed rate limit and server errors to safe messages", () => {
  assert.equal(pageSpeedErrorFromStatus(429).code, "PAGESPEED_RATE_LIMITED");
  assert.equal(pageSpeedErrorFromStatus(503).message, "Google PageSpeed is temporarily unavailable.");
});

test("turns request timeouts into a user-safe PageSpeed error", async () => {
  const fetchImpl: typeof fetch = async () => {
    const error = new Error("aborted");
    error.name = "AbortError";
    throw error;
  };

  await assert.rejects(
    runPageSpeedAudit("https://example.com", "mobile", {
      apiKey: "test-key",
      fetchImpl,
    }),
    (error: unknown) =>
      error instanceof PageSpeedError &&
      error.code === "PAGESPEED_TIMEOUT" &&
      !error.message.includes("test-key")
  );
});

test("uses the requested device strategy and keeps successful parsing provider-backed", async () => {
  let requestedStrategy: string | null = null;
  const fetchImpl: typeof fetch = async (input) => {
    const requestUrl = new URL(input.toString());
    requestedStrategy = requestUrl.searchParams.get("strategy");
    return new Response(JSON.stringify(lighthouseFixture), { status: 200 });
  };

  const result = await runPageSpeedAudit("https://example.com", "desktop", {
    apiKey: "test-key",
    fetchImpl,
  });

  assert.equal(requestedStrategy, "desktop");
  assert.equal(result.scores.performance, 90);
});

test("handles provider HTTP errors without exposing response details", async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response("sensitive provider diagnostic", { status: 429 });

  await assert.rejects(
    runPageSpeedAudit("https://example.com", "mobile", {
      apiKey: "test-key",
      fetchImpl,
    }),
    (error: unknown) =>
      error instanceof PageSpeedError &&
      error.code === "PAGESPEED_RATE_LIMITED" &&
      !error.message.includes("sensitive provider diagnostic")
  );
});
