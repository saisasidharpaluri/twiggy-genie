import type { GradedIntentResult } from "./graders";

export interface EvalSummaryReport {
  timestamp: string;
  baseUrl: string;
  intentsEvaluated: number;
  passedCount: number;
  taskSuccessRate: number;
  constraintViolationCount: number;
  constraintViolationRate: number;
  avgToolCalls: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  totalCostUsd: number;
  avgCostUsd: number;
  results: GradedIntentResult[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  return Math.round(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

export function buildEvalReport(
  baseUrl: string,
  results: GradedIntentResult[]
): EvalSummaryReport {
  const n = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const constraintViolationCount = results.reduce(
    (sum, r) => sum + (r.violations.length > 0 ? 1 : 0),
    0
  );
  const totalToolCalls = results.reduce((sum, r) => sum + r.toolCallCount, 0);
  const latencies = results.map((r) => r.latencyMs);
  const totalLatencyMs = latencies.reduce((sum, ms) => sum + ms, 0);
  const totalCostUsd = results.reduce((sum, r) => sum + r.estimatedCostUsd, 0);

  return {
    timestamp: new Date().toISOString(),
    baseUrl,
    intentsEvaluated: n,
    passedCount,
    taskSuccessRate: n > 0 ? Number(((passedCount / n) * 100).toFixed(1)) : 0,
    constraintViolationCount,
    constraintViolationRate:
      n > 0 ? Number(((constraintViolationCount / n) * 100).toFixed(1)) : 0,
    avgToolCalls: n > 0 ? Number((totalToolCalls / n).toFixed(2)) : 0,
    avgLatencyMs: n > 0 ? Math.round(totalLatencyMs / n) : 0,
    p50LatencyMs: median(latencies),
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    avgCostUsd: n > 0 ? Number((totalCostUsd / n).toFixed(6)) : 0,
    results,
  };
}

export function formatEvalReportMarkdown(report: EvalSummaryReport): string {
  const lines = [
    `# Twiggy Genie Eval Report`,
    ``,
    `- **Run at:** ${report.timestamp}`,
    `- **Target:** ${report.baseUrl}`,
    ``,
    `| Metric | Value |`,
    `|---|---|`,
    `| Intents evaluated | ${report.intentsEvaluated} / 40 |`,
    `| Task success rate | ${report.taskSuccessRate}% (${report.passedCount}/${report.intentsEvaluated}) |`,
    `| Constraint violations | ${report.constraintViolationCount} (${report.constraintViolationRate}%) |`,
    `| Average tool calls per intent | ${report.avgToolCalls} |`,
    `| Avg / p50 latency | ${report.avgLatencyMs} ms / ${report.p50LatencyMs} ms |`,
    `| Total / avg estimated cost | $${report.totalCostUsd.toFixed(6)} / $${report.avgCostUsd.toFixed(6)} |`,
    ``,
    `## Per-Intent Results`,
    ``,
    `| ID | Request | Result | Tool Calls | Latency | Notes |`,
    `|---|---|---|---|---|---|`,
  ];

  for (const r of report.results) {
    const status = r.passed ? "PASS" : "FAIL";
    const notes = r.error
      ? r.error
      : r.passed
        ? r.checks.map((c) => c.name).join(", ")
        : r.checks
            .filter((c) => !c.passed)
            .map((c) => `${c.name} (${c.detail})`)
            .join("; ");
    lines.push(
      `| #${r.intentId} | ${r.text.replaceAll("|", "\\|")} | ${status} | ${r.toolCallCount} | ${r.latencyMs}ms | ${notes.replaceAll("|", "\\|")} |`
    );
  }

  return lines.join("\n");
}
