import {
  PageSpeedError,
  runPageSpeedAudit,
  type PageSpeedDevice,
  type PageSpeedResults,
} from "../src/services/pageSpeedService.js";

const websiteUrl = "https://example.com";
const strategies: PageSpeedDevice[] = ["mobile", "desktop"];

function summarize(strategy: PageSpeedDevice, durationSeconds: number, result: PageSpeedResults) {
  const scores = result.scores;
  const metrics = {
    FCP: result.metrics.firstContentfulPaint.value,
    LCP: result.metrics.largestContentfulPaint.value,
    speedIndex: result.metrics.speedIndex.value,
    TBT: result.metrics.totalBlockingTime.value,
    CLS: result.metrics.cumulativeLayoutShift.value,
  };
  const anyNullResultValue =
    Object.values(scores).some((value) => value === null) ||
    Object.values(result.metrics).some(
      (metric) => metric.value === null || metric.displayValue === null
    ) ||
    result.findings.some(
      (finding) =>
        finding.displayValue === null ||
        finding.category === null ||
        finding.opportunitySavings.milliseconds === null ||
        finding.opportunitySavings.bytes === null
    );
  const opportunitiesCount = result.findings.filter(
    ({ opportunitySavings }) =>
      (opportunitySavings.milliseconds ?? 0) > 0 ||
      (opportunitySavings.bytes ?? 0) > 0
  ).length;

  return {
    strategy,
    durationSeconds,
    scores,
    metrics,
    findingsCount: result.findings.length,
    opportunitiesCount,
    anyNullResultValue,
  };
}

function failureCategory(error: unknown): string {
  if (!(error instanceof PageSpeedError)) return "network";

  switch (error.code) {
    case "PAGESPEED_NOT_CONFIGURED":
      return "missing_api_key";
    case "PAGESPEED_RATE_LIMITED":
      return "quota_or_rate_limit";
    case "PAGESPEED_TIMEOUT":
      return "timeout";
    case "INVALID_WEBSITE_URL":
      return "invalid_url";
    case "PAGESPEED_UNAVAILABLE":
      return "provider_or_key_configuration_unclear";
    default:
      return "provider_response_or_network";
  }
}

let failed = false;

for (const strategy of strategies) {
  const startedAt = Date.now();
  try {
    const result = await runPageSpeedAudit(websiteUrl, strategy);
    console.log(
      JSON.stringify(
        summarize(strategy, Number(((Date.now() - startedAt) / 1000).toFixed(2)), result)
      )
    );
  } catch (error) {
    failed = true;
    console.log(
      JSON.stringify({
        strategy,
        durationSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(2)),
        failureCategory: failureCategory(error),
      })
    );
  }
}

if (failed) process.exitCode = 1;
