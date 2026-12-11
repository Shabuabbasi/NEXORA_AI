export type AuditStatus = "pending" | "in_progress" | "completed" | "failed";
export type AuditDevice = "desktop" | "mobile";
export type RecommendationStatus = "not_requested" | "completed" | "failed";
export type RecommendationPriority = "High" | "Medium" | "Low";
export type RecommendationFailureCode =
  | "AI_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_RATE_LIMITED"
  | "AI_INVALID_RESPONSE"
  | "AI_UNAVAILABLE";

export interface AuditMetric {
  value: number | null;
  displayValue: string | null;
  available: boolean;
}

export interface AuditFinding {
  title: string;
  description: string;
  displayValue: string | null;
  category: string | null;
  score: number | null;
  severity: string | null;
  opportunitySavings: {
    milliseconds: number | null;
    bytes: number | null;
  };
}

export interface AuditRecommendation {
  priority: RecommendationPriority;
  title: string;
  action: string;
  businessReason: string;
  relatedFindings: string[];
}

export interface AuditRecord {
  _id: string;
  websiteUrl: string;
  status: AuditStatus;
  device: AuditDevice;
  scores: Record<string, number | null>;
  metrics: Record<string, AuditMetric>;
  findings: AuditFinding[];
  recommendationsStatus: RecommendationStatus;
  aiSummary: string | null;
  recommendations: AuditRecommendation[];
  recommendationsGeneratedAt: string | null;
  recommendationsModel: string | null;
  recommendationsFailureCode: RecommendationFailureCode | null;
  failureCode: string | null;
  failureReason: string | null;
  createdAt: string;
}

export class AuditApiError extends Error {
  constructor(
    message: string,
    public readonly code: string | null = null,
    public readonly retryAllowed = false
  ) {
    super(message);
    this.name = "AuditApiError";
  }
}

export interface AuditSubmission {
  websiteUrl: string;
  device?: AuditDevice;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isRecommendationPriority(value: string): value is RecommendationPriority {
  return value === "High" || value === "Medium" || value === "Low";
}

function isRecommendationStatus(value: string): value is RecommendationStatus {
  return value === "not_requested" || value === "completed" || value === "failed";
}

function isRecommendationFailureCode(value: string): value is RecommendationFailureCode {
  return (
    value === "AI_NOT_CONFIGURED" ||
    value === "AI_TIMEOUT" ||
    value === "AI_RATE_LIMITED" ||
    value === "AI_INVALID_RESPONSE" ||
    value === "AI_UNAVAILABLE"
  );
}

function parseRecommendations(value: unknown): AuditRecommendation[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): AuditRecommendation[] => {
    if (
      !isRecord(item) ||
      typeof item.title !== "string" ||
      typeof item.action !== "string" ||
      typeof item.businessReason !== "string" ||
      !Array.isArray(item.relatedFindings) ||
      !item.relatedFindings.every((finding) => typeof finding === "string") ||
      typeof item.priority !== "string" ||
      !isRecommendationPriority(item.priority)
    ) {
      return [];
    }

    return [{
      priority: item.priority,
      title: item.title,
      action: item.action,
      businessReason: item.businessReason,
      relatedFindings: item.relatedFindings,
    }];
  });
}

function parseAuditRecord(value: unknown): AuditRecord {
  if (!isRecord(value)) throw new Error("The audit service returned an invalid response.");

  const statuses: AuditStatus[] = ["pending", "in_progress", "completed", "failed"];
  if (
    typeof value._id !== "string" ||
    typeof value.websiteUrl !== "string" ||
    typeof value.status !== "string" ||
    !statuses.includes(value.status as AuditStatus) ||
    (value.device !== "desktop" && value.device !== "mobile") ||
    typeof value.createdAt !== "string" ||
    !isRecord(value.scores) ||
    !isRecord(value.metrics) ||
    !Array.isArray(value.findings)
  ) {
    throw new Error("The audit service returned an invalid response.");
  }

  const scores: Record<string, number | null> = {};
  for (const [category, score] of Object.entries(value.scores)) {
    if (!isNullableNumber(score)) throw new Error("The audit service returned invalid score data.");
    scores[category] = score;
  }

  const metrics: Record<string, AuditMetric> = {};
  for (const [name, metricValue] of Object.entries(value.metrics)) {
    if (
      !isRecord(metricValue) ||
      !isNullableNumber(metricValue.value) ||
      !isNullableString(metricValue.displayValue) ||
      typeof metricValue.available !== "boolean"
    ) {
      throw new Error("The audit service returned invalid metric data.");
    }

    metrics[name] = {
      value: metricValue.value,
      displayValue: metricValue.displayValue,
      available: metricValue.available,
    };
  }

  const findings = value.findings.map((findingValue): AuditFinding => {
    if (
      !isRecord(findingValue) ||
      typeof findingValue.title !== "string" ||
      typeof findingValue.description !== "string" ||
      !isNullableString(findingValue.displayValue) ||
      !isNullableString(findingValue.category) ||
      !isNullableNumber(findingValue.score) ||
      !isNullableString(findingValue.severity) ||
      !isRecord(findingValue.opportunitySavings) ||
      !isNullableNumber(findingValue.opportunitySavings.milliseconds) ||
      !isNullableNumber(findingValue.opportunitySavings.bytes)
    ) {
      throw new Error("The audit service returned invalid finding data.");
    }

    return {
      title: findingValue.title,
      description: findingValue.description,
      displayValue: findingValue.displayValue,
      category: findingValue.category,
      score: findingValue.score,
      severity: findingValue.severity,
      opportunitySavings: {
        milliseconds: findingValue.opportunitySavings.milliseconds,
        bytes: findingValue.opportunitySavings.bytes,
      },
    };
  });

  const recommendationStatus =
    typeof value.recommendationsStatus === "string" &&
    isRecommendationStatus(value.recommendationsStatus)
      ? value.recommendationsStatus
      : "not_requested";
  const recommendationFailureCode =
    typeof value.recommendationsFailureCode === "string" &&
    isRecommendationFailureCode(value.recommendationsFailureCode)
      ? value.recommendationsFailureCode
      : null;

  if (
    value.failureCode !== null && typeof value.failureCode !== "string" ||
    value.failureReason !== null && typeof value.failureReason !== "string" ||
    value.aiSummary !== undefined && !isNullableString(value.aiSummary) ||
    value.recommendationsModel !== undefined && !isNullableString(value.recommendationsModel) ||
    value.recommendationsGeneratedAt !== undefined &&
      !isNullableString(value.recommendationsGeneratedAt)
  ) {
    throw new Error("The audit service returned invalid failure details.");
  }

  return {
    _id: value._id,
    websiteUrl: value.websiteUrl,
    status: value.status as AuditStatus,
    device: value.device,
    scores,
    metrics,
    findings,
    recommendationsStatus: recommendationStatus,
    aiSummary: isNullableString(value.aiSummary) ? value.aiSummary : null,
    recommendations: parseRecommendations(value.recommendations),
    recommendationsGeneratedAt: isNullableString(value.recommendationsGeneratedAt)
      ? value.recommendationsGeneratedAt
      : null,
    recommendationsModel: isNullableString(value.recommendationsModel)
      ? value.recommendationsModel
      : null,
    recommendationsFailureCode: recommendationFailureCode,
    failureCode: value.failureCode as string | null,
    failureReason: value.failureReason as string | null,
    createdAt: value.createdAt,
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("The audit service returned an invalid response.");
  }
}

function getApiError(payload: unknown, status: number): Error {
  if (isRecord(payload)) {
    switch (payload.code) {
      case "PRIVATE_WEBSITE_URL":
        return new Error("Enter a public website URL. Local and private addresses cannot be audited.");
      case "INVALID_WEBSITE_URL":
        return new Error("Enter a valid public website URL using http or https.");
      case "WEBSITE_DNS_FAILED":
        return new Error("The website could not be reached. Check the URL and try again.");
      case "PAGESPEED_RATE_LIMITED":
        return new Error("PageSpeed is busy. Please wait a moment and try again.");
      case "VALIDATION_ERROR":
        return new Error("Please check the website URL and try again.");
      case "INTERNAL_ERROR":
        return new Error("The audit service encountered a problem. Please try again later.");
      case "AI_NOT_CONFIGURED":
        return new AuditApiError("AI recommendations are not available right now.", "AI_NOT_CONFIGURED", true);
      case "AI_TIMEOUT":
        return new AuditApiError("Generating recommendations took too long. Please try again.", "AI_TIMEOUT", true);
      case "AI_RATE_LIMITED":
        return new AuditApiError("AI recommendations are temporarily rate-limited. Please try again later.", "AI_RATE_LIMITED", true);
      case "AI_INVALID_RESPONSE":
        return new AuditApiError("AI recommendations could not be validated. Please try again.", "AI_INVALID_RESPONSE", true);
      case "AI_UNAVAILABLE":
        return new AuditApiError("AI recommendations are temporarily unavailable. Please try again.", "AI_UNAVAILABLE", true);
    }
  }

  if (status === 429) {
    return new AuditApiError("Too many requests. Please wait and try again.", "AI_RATE_LIMITED", true);
  }
  return new Error("The audit could not be submitted. Please try again.");
}

export async function submitAudit(values: AuditSubmission): Promise<AuditRecord> {
  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}/api/audits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        websiteUrl: values.websiteUrl,
        device: values.device ?? "desktop",
      }),
    });
  } catch {
    throw new Error("Could not reach the audit service. Check that the backend is running and try again.");
  }

  const payload = await readJson(response);
  if (!response.ok || !isRecord(payload) || payload.success !== true) {
    throw getApiError(payload, response.status);
  }

  return parseAuditRecord(payload.data);
}

export async function requestRecommendations(auditId: string): Promise<AuditRecord> {
  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  let response: Response;

  try {
    response = await fetch(
      `${apiBaseUrl}/api/audits/${encodeURIComponent(auditId)}/recommendations`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      }
    );
  } catch {
    if (controller.signal.aborted) {
      throw new AuditApiError("Generating recommendations took too long. Please try again.", "AI_TIMEOUT", true);
    }
    throw new AuditApiError(
      "The recommendation service could not be reached. Please try again.",
      "AI_UNAVAILABLE",
      true
    );
  } finally {
    clearTimeout(timeout);
  }

  const payload = await readJson(response);
  if (!response.ok || !isRecord(payload) || payload.success !== true) {
    throw getApiError(payload, response.status);
  }
  return parseAuditRecord(payload.data);
}
