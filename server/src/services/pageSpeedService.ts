import { environment } from "../config/environment.js";

const PAGE_SPEED_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const REQUEST_TIMEOUT_MS = 30_000;
const categories = ["performance", "accessibility", "best-practices", "seo"] as const;
const metricAuditIds = {
  firstContentfulPaint: "first-contentful-paint",
  largestContentfulPaint: "largest-contentful-paint",
  speedIndex: "speed-index",
  totalBlockingTime: "total-blocking-time",
  cumulativeLayoutShift: "cumulative-layout-shift",
} as const;

export type PageSpeedDevice = "desktop" | "mobile";

export interface PageSpeedMetric {
  value: number | null;
  displayValue: string | null;
  available: boolean;
}

export interface PageSpeedFinding {
  title: string;
  description: string;
  displayValue: string | null;
  category: string | null;
  score: number | null;
  severity: "poor" | "needs-improvement" | null;
  opportunitySavings: {
    milliseconds: number | null;
    bytes: number | null;
  };
}

export interface PageSpeedResults {
  scores: Record<(typeof categories)[number], number | null>;
  metrics: Record<keyof typeof metricAuditIds, PageSpeedMetric>;
  findings: PageSpeedFinding[];
}

export class PageSpeedError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "PageSpeedError";
  }
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parsePageSpeedResponse(payload: unknown): PageSpeedResults {
  const root = asRecord(payload);
  const lighthouse = asRecord(root?.lighthouseResult);
  if (!lighthouse) {
    throw new PageSpeedError("INVALID_PROVIDER_RESPONSE", "Google PageSpeed returned an incomplete result.");
  }

  const categoryData = asRecord(lighthouse.categories);
  const audits = asRecord(lighthouse.audits);
  const categoryNames = new Map<string, string>();

  for (const [categoryKey, categoryValue] of Object.entries(categoryData ?? {})) {
    const category = asRecord(categoryValue);
    const auditRefs = Array.isArray(category?.auditRefs) ? category.auditRefs : [];
    for (const refValue of auditRefs) {
      const ref = asRecord(refValue);
      if (typeof ref?.id === "string" && !categoryNames.has(ref.id)) {
        categoryNames.set(ref.id, asString(category?.title) ?? categoryKey);
      }
    }
  }

  const scores = Object.fromEntries(
    categories.map((key) => {
      const id = key === "best-practices" ? "best-practices" : key;
      const category = asRecord(categoryData?.[id]);
      const score = asFiniteNumber(category?.score);
      return [key, score === null ? null : Math.round(score * 100)];
    })
  ) as PageSpeedResults["scores"];

  const metrics = Object.fromEntries(
    Object.entries(metricAuditIds).map(([name, auditId]) => {
      const audit = asRecord(audits?.[auditId]);
      const value = asFiniteNumber(audit?.numericValue);
      const displayValue = asString(audit?.displayValue);
      return [
        name,
        {
          value,
          displayValue,
          available: value !== null || displayValue !== null,
        },
      ];
    })
  ) as PageSpeedResults["metrics"];

  const findings: PageSpeedFinding[] = [];
  for (const [id, value] of Object.entries(audits ?? {})) {
    const audit = asRecord(value);
    const score = asFiniteNumber(audit?.score);
    const mode = asString(audit?.scoreDisplayMode);
    if (
      !audit ||
      typeof audit.title !== "string" ||
      typeof audit.description !== "string" ||
      score === null ||
      score >= 1 ||
      mode === "notApplicable" ||
      mode === "manual" ||
      mode === "informative"
    ) {
      continue;
    }

    const details = asRecord(audit.details);
    const displayValue = asString(audit.displayValue);

    findings.push({
      title: audit.title,
      description: audit.description,
      displayValue,
      category: categoryNames.get(id) ?? null,
      score,
      severity: null,
      opportunitySavings: {
        milliseconds: asFiniteNumber(details?.overallSavingsMs),
        bytes: asFiniteNumber(details?.overallSavingsBytes),
      },
    });
  }

  return { scores, metrics, findings };
}

export function pageSpeedErrorFromStatus(status: number): PageSpeedError {
  if (status === 400) {
    return new PageSpeedError("INVALID_WEBSITE_URL", "Google PageSpeed could not analyze this website URL.");
  }
  if (status === 429) {
    return new PageSpeedError("PAGESPEED_RATE_LIMITED", "Google PageSpeed is rate-limiting requests. Try again later.");
  }
  if (status === 403) {
    return new PageSpeedError("PAGESPEED_UNAVAILABLE", "Google PageSpeed is unavailable for this request.");
  }
  if (status >= 500) {
    return new PageSpeedError("PAGESPEED_UNAVAILABLE", "Google PageSpeed is temporarily unavailable.");
  }
  return new PageSpeedError("PAGESPEED_REQUEST_FAILED", "Google PageSpeed could not complete this audit.");
}

interface PageSpeedRequestOptions {
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export async function runPageSpeedAudit(
  websiteUrl: string,
  device: PageSpeedDevice,
  options: PageSpeedRequestOptions = {}
): Promise<PageSpeedResults> {
  const apiKey = options.apiKey ?? environment.pageSpeedApiKey;
  if (!apiKey) {
    throw new PageSpeedError("PAGESPEED_NOT_CONFIGURED", "PageSpeed analysis is not configured.");
  }

  const requestUrl = new URL(PAGE_SPEED_ENDPOINT);
  requestUrl.searchParams.set("url", websiteUrl);
  requestUrl.searchParams.set("strategy", device);
  requestUrl.searchParams.set("key", apiKey);
  for (const category of categories) {
    requestUrl.searchParams.append("category", category);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  try {
    const response = await (options.fetchImpl ?? fetch)(requestUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw pageSpeedErrorFromStatus(response.status);

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new PageSpeedError("INVALID_PROVIDER_RESPONSE", "Google PageSpeed returned an invalid response.");
    }

    const root = asRecord(payload);
    const providerError = asRecord(root?.error);
    if (providerError) {
      const status = asFiniteNumber(providerError.code);
      throw pageSpeedErrorFromStatus(status ?? 502);
    }
    return parsePageSpeedResponse(payload);
  } catch (error) {
    if (error instanceof PageSpeedError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new PageSpeedError("PAGESPEED_TIMEOUT", "Google PageSpeed took too long to respond. Try again.");
    }
    throw new PageSpeedError("PAGESPEED_UNAVAILABLE", "Google PageSpeed could not be reached. Try again later.");
  } finally {
    clearTimeout(timeout);
  }
}
