const radius = 32;
const circumference = 2 * Math.PI * radius;

export function scoreTone(score: number | null | undefined): "good" | "warn" | "bad" | "none" {
  if (typeof score !== "number" || !Number.isFinite(score)) return "none";
  if (score >= 90) return "good";
  if (score >= 50) return "warn";
  return "bad";
}

const strokeByTone = {
  good: "stroke-good",
  warn: "stroke-warn",
  bad: "stroke-bad",
  none: "stroke-transparent",
} as const;

/**
 * A single score ring. The colour carries meaning (Lighthouse bands: 90+, 50 to 89, below 50).
 * An unavailable score is a dash on an empty track, never a zero.
 */
export function ScoreDial({
  score,
  size = 80,
  label,
}: {
  score: number | null | undefined;
  size?: number;
  label?: string;
}) {
  const tone = scoreTone(score);
  const value = typeof score === "number" && Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null;
  const dash = value === null ? 0 : (value / 100) * circumference;

  return (
    <div
      role="img"
      aria-label={label ? `${label}: ${value === null ? "unavailable" : `${value} out of 100`}` : undefined}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90">
        <circle cx="40" cy="40" r={radius} fill="none" className="stroke-raised" strokeWidth="5" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          className={strokeByTone[tone]}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
      <span
        aria-hidden="true"
        className={`font-mono tabular-nums ${value === null ? "text-ink-3" : "text-ink"} ${size >= 72 ? "text-2xl" : "text-lg"}`}
      >
        {value === null ? "–" : value}
      </span>
    </div>
  );
}
