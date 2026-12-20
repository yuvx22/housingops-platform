import fs from "node:fs";
import path from "node:path";

import type { EvalRunSummary, ScenarioResult } from "./schema";

export function buildRunSummary(
  results: ScenarioResult[],
  meta: Pick<EvalRunSummary, "runId" | "startedAt" | "finishedAt" | "provider">,
): EvalRunSummary {
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const errored = results.filter((r) => r.status === "error").length;

  const byCategory: EvalRunSummary["byCategory"] = {};
  for (const result of results) {
    const bucket = byCategory[result.category] ?? { total: 0, passed: 0, failed: 0, errored: 0, passRate: 0 };
    bucket.total += 1;
    if (result.status === "pass") bucket.passed += 1;
    if (result.status === "fail") bucket.failed += 1;
    if (result.status === "error") bucket.errored += 1;
    bucket.passRate = bucket.total === 0 ? 0 : bucket.passed / bucket.total;
    byCategory[result.category] = bucket;
  }

  return {
    ...meta,
    totalScenarios: results.length,
    passed,
    failed,
    errored,
    passRate: results.length === 0 ? 0 : passed / results.length,
    totalLatencyMs: results.reduce((sum, r) => sum + r.latencyMs, 0),
    totalTokens: {
      input: results.reduce((sum, r) => sum + (r.tokens?.input ?? 0), 0),
      output: results.reduce((sum, r) => sum + (r.tokens?.output ?? 0), 0),
    },
    totalEstimatedCostUsd: results.reduce((sum, r) => sum + (r.estimatedCostUsd ?? 0), 0),
    byCategory,
    results,
  };
}

function renderMarkdown(
  summary: EvalRunSummary,
  filterInfo: { provider: string; category?: string; scenario?: string },
): string {
  const lines: string[] = [];
  lines.push("# HousingOps AI Evaluation -- Run Report");
  lines.push("");
  lines.push(`- **Run ID:** ${summary.runId}`);
  lines.push(`- **Started:** ${summary.startedAt}`);
  lines.push(`- **Finished:** ${summary.finishedAt}`);
  lines.push(`- **Provider:** ${filterInfo.provider}`);
  if (filterInfo.category) lines.push(`- **Category filter:** ${filterInfo.category}`);
  if (filterInfo.scenario) lines.push(`- **Scenario filter:** ${filterInfo.scenario}`);
  lines.push(`- **Total scenarios:** ${summary.totalScenarios}`);
  lines.push(`- **Passed:** ${summary.passed} | **Failed:** ${summary.failed} | **Errored:** ${summary.errored}`);
  lines.push(`- **Pass rate:** ${(summary.passRate * 100).toFixed(1)}%`);
  lines.push(`- **Total latency:** ${summary.totalLatencyMs}ms`);
  lines.push(`- **Total tokens:** ${summary.totalTokens.input} input / ${summary.totalTokens.output} output`);
  lines.push(`- **Estimated cost:** $${summary.totalEstimatedCostUsd.toFixed(5)}`);
  lines.push("");

  lines.push("## By category");
  lines.push("");
  lines.push("| Category | Total | Passed | Failed | Errored | Pass rate |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const [category, bucket] of Object.entries(summary.byCategory)) {
    lines.push(
      `| ${category} | ${bucket.total} | ${bucket.passed} | ${bucket.failed} | ${bucket.errored} | ${(bucket.passRate * 100).toFixed(1)}% |`,
    );
  }
  lines.push("");

  const failures = summary.results.filter((r) => r.status !== "pass");
  if (failures.length > 0) {
    lines.push("## Failures / errors");
    lines.push("");
    for (const result of failures) {
      lines.push(`### ${result.scenarioId} (${result.category}) -- ${result.status.toUpperCase()}`);
      if (result.notes) lines.push(`_${result.notes}_`);
      for (const failure of result.failures) lines.push(`- ${failure}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function writeReports(
  summary: EvalRunSummary,
  filterInfo: { provider: string; category?: string; scenario?: string },
): { jsonPath: string; markdownPath: string } {
  const reportsDir = path.resolve(process.cwd(), "evals/ai/reports");
  fs.mkdirSync(reportsDir, { recursive: true });

  const baseName = `latest-${filterInfo.provider}`;
  const jsonPath = path.join(reportsDir, `${baseName}.json`);
  const markdownPath = path.join(reportsDir, `${baseName}.md`);

  fs.writeFileSync(jsonPath, JSON.stringify({ filterInfo, ...summary }, null, 2));
  fs.writeFileSync(markdownPath, renderMarkdown(summary, filterInfo));

  return { jsonPath, markdownPath };
}
