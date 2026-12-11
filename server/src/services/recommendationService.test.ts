import test from "node:test";
import assert from "node:assert/strict";
import diagnosticsChannel from "node:diagnostics_channel";
import { Audit } from "../models/Audit.js";
import { AppError } from "../utils/AppError.js";
import {
  buildRecommendationInput,
  requestAuditRecommendations,
  RecommendationServiceError,
  type GeminiRequestDiagnostic,
  type RecommendationAIClient,
  type RecommendationInput,
} from "./recommendationService.js";

const findingTitles = [
  "Compress large images",
  "Reduce unused CSS",
  "Avoid render-blocking resources",
];

function validOutput(relatedFinding = findingTitles[0]): string {
  return JSON.stringify({
    aiSummary:
      "Performance is the weakest measured category in this audit. The findings below identify specific changes to review.",
    recommendations: ["High", "Medium", "Low", "Low"].map((priority, index) => ({
      priority,
      title: `Recommendation ${index + 1}`,
      action: "Review and address the referenced finding.",
      businessReason: "This can improve the experience for visitors.",
      relatedFindings: [relatedFinding],
    })),
  });
}

function makeAudit(
  status = "completed",
  recommendationsStatus = "not_requested"
): {
  audit: ReturnType<typeof Audit.hydrate>;
  getSaveCount: () => number;
} {
  const audit = Audit.hydrate({
    _id: "64b000000000000000000001",
    websiteUrl: "https://private-audit-url.example/path",
    status,
    device: "desktop",
    scores: {
      performance: 55,
      accessibility: 80,
      "best-practices": 90,
      seo: 75,
    },
    metrics: {
      firstContentfulPaint: { value: 1500, displayValue: "1.5 s", available: true },
      largestContentfulPaint: { value: 3000, displayValue: "3.0 s", available: true },
      speedIndex: { value: 2000, displayValue: "2.0 s", available: true },
      totalBlockingTime: { value: 350, displayValue: "350 ms", available: true },
      cumulativeLayoutShift: { value: 0.1, displayValue: "0.1", available: true },
    },
    findings: findingTitles.map((title, index) => ({
      title,
      category: "Performance",
      score: [0.2, 0.5, 0.8][index],
      displayValue: `Potential savings ${index + 1}`,
      description: `Review [the provider documentation](https://docs.example.com/${index}).`,
      severity: null,
      opportunitySavings: { milliseconds: 300 - index, bytes: 1000 - index },
    })),
    recommendationsStatus,
    recommendations: [],
  });
  let saveCount = 0;
  audit.save = async () => {
    saveCount += 1;
    return audit;
  };
  return { audit, getSaveCount: () => saveCount };
}

function makeClient(
  generate: (model: string, input: RecommendationInput) => Promise<string>
): RecommendationAIClient {
  return { generate };
}

test("stores valid AI recommendations and the configured model", async () => {
  const { audit, getSaveCount } = makeAudit();
  let requestedModel = "";

  const result = await requestAuditRecommendations("audit-id", {
    geminiApiKey: "test-key",
    model: "test-model",
    findAudit: async () => audit,
    client: makeClient(async (model) => {
      requestedModel = model;
      return validOutput();
    }),
  });

  assert.equal(result.get("recommendationsStatus"), "completed");
  assert.equal(result.get("aiSummary"), "Performance is the weakest measured category in this audit. The findings below identify specific changes to review.");
  assert.equal(result.get("recommendationsModel"), "gemini:test-model");
  assert.equal(getSaveCount(), 1);
  assert.equal(requestedModel, "test-model");
});

test("invalid AI JSON records a safe failure and preserves measured audit data", async () => {
  const { audit } = makeAudit();
  const originalScores = audit.get("scores");

  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: "test-key",
      model: "test-model",
      findAudit: async () => audit,
      client: makeClient(async () => "{invalid json"),
    }),
    (error: unknown) =>
      error instanceof RecommendationServiceError &&
      error.code === "AI_INVALID_RESPONSE"
  );

  assert.equal(audit.get("status"), "completed");
  assert.equal(audit.get("recommendationsStatus"), "failed");
  assert.equal(audit.get("recommendationsFailureCode"), "AI_INVALID_RESPONSE");
  assert.equal(audit.get("scores"), originalScores);
});

test("drops recommendations that cite only invented finding titles", async () => {
  const { audit } = makeAudit();
  const output = JSON.parse(validOutput()) as {
    aiSummary: string;
    recommendations: Array<Record<string, unknown>>;
  };
  output.recommendations[0].relatedFindings = ["Invented audit finding"];

  await requestAuditRecommendations("audit-id", {
    geminiApiKey: "test-key",
    model: "test-model",
    findAudit: async () => audit,
    client: makeClient(async () => JSON.stringify(output)),
  });

  const recommendations = audit.get("recommendations");
  assert.ok(Array.isArray(recommendations));
  assert.equal(recommendations.length, 3);
});

test("sends only allowed audit context and strips markdown link destinations", () => {
  const websiteUrl = "https://private-audit-url.example";
  const storedSource = {
    websiteUrl,
    name: "Sensitive Person",
    email: "private@example.com",
    businessName: "Private Business",
    device: "mobile",
    scores: { performance: 50, accessibility: 60, "best-practices": 70, seo: 80 },
    metrics: {
      firstContentfulPaint: {
        value: 123,
        displayValue: "123 ms",
        available: true,
      },
    },
    findings: [
      {
        title: "Slow image loading",
        category: "Performance",
        score: 0.4,
        displayValue: "Potential savings",
        description: `See [private person](https://private.example/path) at ${websiteUrl} or private@example.com.`,
      },
    ],
  };

  const input = buildRecommendationInput(storedSource);
  const serializedInput = JSON.stringify(input);

  assert.deepEqual(Object.keys(input).sort(), ["device", "findings", "metrics", "scores"]);
  assert.equal(
    input.findings[0].description,
    "See private person at  or [redacted email]."
  );
  assert.equal(serializedInput.includes(storedSource.websiteUrl), false);
  assert.equal(serializedInput.includes(storedSource.name), false);
  assert.equal(serializedInput.includes(storedSource.email), false);
  assert.equal(serializedInput.includes(storedSource.businessName), false);
});

test("rejects recommendation requests for audits that are not completed", async () => {
  const { audit } = makeAudit("failed");
  let clientCalls = 0;

  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: "test-key",
      model: "test-model",
      findAudit: async () => audit,
      client: makeClient(async () => {
        clientCalls += 1;
        return validOutput();
      }),
    }),
    (error: unknown) => error instanceof AppError && error.statusCode === 409
  );

  assert.equal(clientCalls, 0);
});

test("returns completed cached recommendations without another AI request", async () => {
  const { audit } = makeAudit("completed", "completed");
  let clientCalls = 0;

  const result = await requestAuditRecommendations("audit-id", {
    geminiApiKey: "test-key",
    model: "test-model",
    findAudit: async () => audit,
    client: makeClient(async () => {
      clientCalls += 1;
      return validOutput();
    }),
  });

  assert.equal(result, audit);
  assert.equal(clientCalls, 0);
});

test("records and returns AI_NOT_CONFIGURED when the key is missing", async () => {
  const { audit } = makeAudit();

  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: "",
      model: "test-model",
      findAudit: async () => audit,
      client: makeClient(async () => validOutput()),
    }),
    (error: unknown) =>
      error instanceof RecommendationServiceError &&
      error.code === "AI_NOT_CONFIGURED"
  );

  assert.equal(audit.get("recommendationsStatus"), "failed");
  assert.equal(audit.get("recommendationsFailureCode"), "AI_NOT_CONFIGURED");
});

test("sends a structured Gemini request with its key in the header", async () => {
  const { audit } = makeAudit();
  const fakeKey = "test-gemini-secret";
  const diagnostics: GeminiRequestDiagnostic[] = [];
  const captured: {
    request: {
      url: string;
      headers: Headers;
      body: Record<string, unknown>;
    } | null;
  } = { request: null };

  const fetchImplementation: typeof fetch = async (input, init) => {
    captured.request = {
      url: String(input),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    };
    return new Response(JSON.stringify({
      candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text: validOutput() }] },
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestAuditRecommendations("audit-id", {
    geminiApiKey: fakeKey,
    model: "gemini-test-model",
    findAudit: async () => audit,
    fetchImplementation,
    diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
  });

  assert.equal(result.get("recommendationsModel"), "gemini:gemini-test-model");
  const capturedRequest = captured.request;
  assert.ok(capturedRequest);
  assert.equal(capturedRequest.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent");
  assert.equal(capturedRequest.url.includes(fakeKey), false);
  assert.equal(capturedRequest.headers.get("x-goog-api-key"), fakeKey);
  const generationConfig = capturedRequest.body.generationConfig as Record<string, unknown>;
  assert.equal(generationConfig.responseMimeType, "application/json");
  assert.ok(generationConfig.responseSchema);
  const systemInstruction = capturedRequest.body.systemInstruction as {
    parts: Array<{ text: string }>;
  };
  assert.match(systemInstruction.parts[0].text, /business benefit/);
  assert.match(systemInstruction.parts[0].text, /one short plain-language sentence/);
  assert.match(systemInstruction.parts[0].text, /Do not repeat or restate the technical finding description/);
  assert.match(systemInstruction.parts[0].text, /Do not guarantee results/);
  const contents = capturedRequest.body.contents as Array<{ parts: Array<{ text: string }> }>;
  assert.equal(contents[0].parts[0].text.includes("private-audit-url.example"), false);
  assert.deepEqual(diagnostics.map((diagnostic) => diagnostic.event), [
    "gemini_request_started",
    "gemini_request_succeeded",
  ]);
  assert.ok(Number.isFinite(Date.parse(diagnostics[0].startedAt)));
  assert.ok(diagnostics[1].durationMs && typeof diagnostics[1].durationMs === "number");
  assert.equal(JSON.stringify(diagnostics).includes(fakeKey), false);
  assert.equal(JSON.stringify(diagnostics).includes("private-audit-url.example"), false);
  assert.equal(JSON.stringify(diagnostics).includes("Compress large images"), false);
});

test("logs safe diagnostics and classifies Gemini HTTP errors", async () => {
  const cases: Array<{
    status: number;
    providerStatus: string;
    providerCategory: string;
    expectedCode: "AI_RATE_LIMITED" | "AI_UNAVAILABLE";
  }> = [
    { status: 400, providerStatus: "INVALID_ARGUMENT", providerCategory: "invalid_request", expectedCode: "AI_UNAVAILABLE" },
    { status: 403, providerStatus: "PERMISSION_DENIED", providerCategory: "permission_error", expectedCode: "AI_UNAVAILABLE" },
    { status: 429, providerStatus: "RESOURCE_EXHAUSTED", providerCategory: "quota_error", expectedCode: "AI_RATE_LIMITED" },
    { status: 500, providerStatus: "INTERNAL", providerCategory: "upstream_error", expectedCode: "AI_UNAVAILABLE" },
    { status: 503, providerStatus: "UNAVAILABLE", providerCategory: "upstream_error", expectedCode: "AI_UNAVAILABLE" },
  ];

  for (const { status, providerStatus, providerCategory, expectedCode } of cases) {
    const { audit } = makeAudit();
    const originalScores = audit.get("scores");
    const diagnostics: GeminiRequestDiagnostic[] = [];
    await assert.rejects(
      requestAuditRecommendations("audit-id", {
        geminiApiKey: "test-key",
        model: "gemini-test-model",
        findAudit: async () => audit,
        fetchImplementation: async () => new Response(JSON.stringify({
          error: {
            code: status,
            status: providerStatus,
            message: "Private provider text: Sensitive Person, private@example.com, Private Business.",
          },
        }), { status }),
        diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
      }),
      (error: unknown) =>
        error instanceof RecommendationServiceError &&
        error.code === expectedCode
    );
    assert.equal(audit.get("recommendationsFailureCode"), expectedCode);
    assert.equal(audit.get("status"), "completed");
    assert.equal(audit.get("scores"), originalScores);
    const failure = diagnostics[1];
    assert.equal(failure.event, "gemini_request_failed");
    assert.equal(failure.failureType, "http_error");
    assert.equal(failure.httpStatus, status);
    assert.equal(failure.providerStatus, providerStatus);
    assert.equal(failure.providerCode, status);
    assert.equal(failure.providerCategory, providerCategory);
    const serializedDiagnostics = JSON.stringify(diagnostics);
    assert.equal(serializedDiagnostics.includes("Private provider text"), false);
    assert.equal(serializedDiagnostics.includes("Sensitive Person"), false);
    assert.equal(serializedDiagnostics.includes("private@example.com"), false);
    assert.equal(serializedDiagnostics.includes("Private Business"), false);
    assert.equal(serializedDiagnostics.includes("private-audit-url.example"), false);
  }
});

test("distinguishes connection and response timeouts without logging request data", async () => {
  const fakeKey = "test-gemini-timeout-secret";
  const timeoutCases: Array<{
    failureType: string;
    fetchImplementation: typeof fetch;
  }> = [
    {
      failureType: "connection_timeout",
      fetchImplementation: async (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) {
            reject(new Error("Missing test abort signal"));
            return;
          }
          signal.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true }
          );
        }),
    },
    {
      failureType: "response_timeout",
      fetchImplementation: async (_input, init) => {
        const response = new Response("{}");
        Object.defineProperty(response, "json", {
          value: () =>
            new Promise<unknown>((_resolve, reject) => {
              const signal = init?.signal;
              if (!signal) {
                reject(new Error("Missing test abort signal"));
                return;
              }
              signal.addEventListener(
                "abort",
                () => reject(new DOMException("Aborted", "AbortError")),
                { once: true }
              );
            }),
        });
        return response;
      },
    },
    {
      failureType: "connection_timeout",
      fetchImplementation: async () => {
        throw Object.assign(new Error("ETIMEDOUT: private connection details"), {
          code: "ETIMEDOUT",
        });
      },
    },
  ];

  for (const { failureType, fetchImplementation } of timeoutCases) {
    const { audit } = makeAudit();
    const originalScores = audit.get("scores");
    const diagnostics: GeminiRequestDiagnostic[] = [];
    await assert.rejects(
      requestAuditRecommendations("audit-id", {
        geminiApiKey: fakeKey,
        model: "gemini-test-model",
        timeoutMs: 5,
        findAudit: async () => audit,
        fetchImplementation,
        diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
      }),
      (error: unknown) =>
        error instanceof RecommendationServiceError &&
        error.code === "AI_TIMEOUT"
    );

    assert.equal(audit.get("recommendationsStatus"), "failed");
    assert.equal(audit.get("recommendationsFailureCode"), "AI_TIMEOUT");
    assert.equal(audit.get("status"), "completed");
    assert.equal(audit.get("scores"), originalScores);
    const failure = diagnostics[1];
    assert.equal(failure.failureType, failureType);
    assert.equal(failure.timeoutMs, 5);
    assert.equal(typeof failure.durationMs, "number");
    assert.equal(
      failure.httpStatus,
      failureType === "response_timeout" ? 200 : null
    );
    assert.equal(JSON.stringify(diagnostics).includes(fakeKey), false);
    assert.equal(JSON.stringify(diagnostics).includes("private-audit-url.example"), false);
  }
});

test("uses Undici diagnostics to locate a timeout without exposing request details", async () => {
  const request = {
    origin: "https://generativelanguage.googleapis.com",
    method: "POST",
    path: "/v1beta/models/private-model:generateContent",
  };
  const connectParams = {
    hostname: "generativelanguage.googleapis.com",
    protocol: "https:",
  };
  const scenarios = [
    {
      events: [
        ["undici:request:create", { request }],
        ["undici:client:beforeConnect", { connectParams }],
      ] as const,
      failureType: "connection_timeout",
      networkStage: "connecting_or_tls",
      connected: false,
      bodySent: false,
    },
    {
      events: [
        ["undici:request:create", { request }],
        ["undici:client:beforeConnect", { connectParams }],
        ["undici:client:connected", { connectParams }],
        ["undici:request:bodySent", { request }],
      ] as const,
      failureType: "response_headers_timeout",
      networkStage: "waiting_response_headers",
      connected: true,
      bodySent: true,
    },
  ];

  for (const scenario of scenarios) {
    const { audit } = makeAudit();
    const diagnostics: GeminiRequestDiagnostic[] = [];
    const fetchImplementation: typeof fetch = async (_input, init) => {
      for (const [channelName, message] of scenario.events) {
        diagnosticsChannel.channel(channelName).publish(message);
      }

      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("Missing test abort signal"));
          return;
        }
        signal.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true }
        );
      });
    };

    await assert.rejects(
      requestAuditRecommendations("audit-id", {
        geminiApiKey: "test-key",
        model: "private-model",
        timeoutMs: 5,
        findAudit: async () => audit,
        fetchImplementation,
        diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
      }),
      (error: unknown) =>
        error instanceof RecommendationServiceError &&
        error.code === "AI_TIMEOUT"
    );

    const failure = diagnostics[1];
    assert.equal(failure.failureType, scenario.failureType);
    assert.equal(failure.networkStage, scenario.networkStage);
    assert.equal(failure.transportConnected, scenario.connected);
    assert.equal(failure.requestBodySent, scenario.bodySent);
    assert.equal(failure.responseHeadersReceived, false);
    assert.equal(JSON.stringify(diagnostics).includes("private-model"), false);
    assert.equal(JSON.stringify(diagnostics).includes("generativelanguage.googleapis.com"), false);
  }
});

test("logs network errors without exposing exception or audit details", async () => {
  const { audit } = makeAudit();
  const fakeKey = "test-gemini-network-secret";
  const diagnostics: GeminiRequestDiagnostic[] = [];

  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: fakeKey,
      model: "gemini-test-model",
      findAudit: async () => audit,
      fetchImplementation: async () => {
        throw new TypeError(`Failed to connect using ${fakeKey} for private-audit-url.example`);
      },
      diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
    }),
    (error: unknown) =>
      error instanceof RecommendationServiceError &&
      error.code === "AI_UNAVAILABLE"
  );

  const failure = diagnostics[1];
  assert.equal(failure.failureType, "network_error");
  assert.equal(failure.httpStatus, null);
  const serializedDiagnostics = JSON.stringify(diagnostics);
  assert.equal(serializedDiagnostics.includes(fakeKey), false);
  assert.equal(serializedDiagnostics.includes("private-audit-url.example"), false);
  assert.equal(serializedDiagnostics.includes("Failed to connect"), false);
});

test("maps safety-filtered Gemini responses to a safe invalid-response failure", async () => {
  const { audit } = makeAudit();
  const diagnostics: GeminiRequestDiagnostic[] = [];
  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: "test-key",
      model: "gemini-test-model",
      findAudit: async () => audit,
      fetchImplementation: async () => new Response(JSON.stringify({
        promptFeedback: { blockReason: "SAFETY" },
        candidates: [],
      }), { status: 200 }),
      diagnosticLogger: (diagnostic) => diagnostics.push(diagnostic),
    }),
    (error: unknown) =>
      error instanceof RecommendationServiceError &&
      error.code === "AI_INVALID_RESPONSE"
  );
  assert.equal(diagnostics[1].failureType, "invalid_response");
});

test("requires a model name only when recommendations are requested", async () => {
  const { audit } = makeAudit();
  let clientCalls = 0;

  await assert.rejects(
    requestAuditRecommendations("audit-id", {
      geminiApiKey: "test-key",
      model: "",
      findAudit: async () => audit,
      client: makeClient(async () => {
        clientCalls += 1;
        return validOutput();
      }),
    }),
    (error: unknown) =>
      error instanceof RecommendationServiceError &&
      error.code === "AI_NOT_CONFIGURED"
  );

  assert.equal(clientCalls, 0);
});

test("returns 404 for an audit that does not exist", async () => {
  await assert.rejects(
    requestAuditRecommendations("missing-id", { findAudit: async () => null }),
    (error: unknown) => error instanceof AppError && error.statusCode === 404
  );
});
