import fs from "node:fs";
import path from "node:path";

// HousingOps AI Evaluation Foundation -- CLI runner (Cycle 18).
//
// Usage:
//   npm run ai:eval                                  (local provider, all scenarios, zero cost)
//   npm run ai:eval -- --provider local
//   npm run ai:eval -- --category operational-facts
//   npm run ai:eval -- --scenario AI-OPS-001
//   npm run ai:eval -- --provider anthropic --category terminology-redaction --limit 5
//
// Cost safety (per the Cycle 18 work order): the default command NEVER
// spends Anthropic API money. --provider anthropic requires an explicit
// --category or --scenario filter (never the full 100+ scenario suite in one
// run), is capped at --limit scenarios (default 5, hard max 20), and refuses
// to proceed if the pre-flight worst-case cost estimate reaches $1.

// --- .env loading (mirrors scripts/verify-anthropic.ts) --------------------
function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const contents = fs.readFileSync(filePath, "utf8");
  for (const rawLine of contents.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

function redactSecrets(text: string): string {
  return text.replace(/sk-ant-[A-Za-z0-9\-_]+/g, "[REDACTED]");
}

// --- Argument parsing --------------------------------------------------
type Args = {
  provider: "local" | "anthropic";
  category?: string;
  scenario?: string;
  limit: number;
};

function parseArgs(argv: string[]): Args {
  const args: Args = { provider: "local", limit: 5 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--provider") args.provider = argv[++i] as Args["provider"];
    else if (arg === "--category") args.category = argv[++i];
    else if (arg === "--scenario") args.scenario = argv[++i];
    else if (arg === "--limit") args.limit = Number(argv[++i]);
  }
  return args;
}

const MAX_ANTHROPIC_LIMIT = 20;
const HARD_STOP_COST_USD = 1.0;
// Worst-case per-call output tokens, matching scripts/verify-anthropic.ts's
// MAX_TOKENS_BY_METHOD and lib/ai/anthropicProvider.ts's max_tokens values.
const WORST_CASE_OUTPUT_TOKENS_BY_FEATURE: Record<string, number> = {
  "inspection-notes-draft": 2048,
  "issue-task-suggestion": 1024,
  "assistant-qa": 512,
};
const WORST_CASE_INPUT_TOKENS_PER_SCENARIO = 600; // generous estimate for these short synthetic prompts
// Pricing keyed by real model ID -- kept in sync with
// evals/ai/providerInstrumentation.ts / scripts/verify-anthropic.ts.
const PRICING: Record<string, { inputPerMTok: number; outputPerMTok: number }> = {
  "claude-opus-4-8": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-opus-5": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-sonnet-5": { inputPerMTok: 3, outputPerMTok: 15 },
  "claude-haiku-4-5": { inputPerMTok: 1, outputPerMTok: 5 },
};

function estimateWorstCaseCost(scenarios: Array<{ feature: string }>, model: string): number {
  const rate = PRICING[model];
  if (!rate) {
    throw new Error(
      `No known pricing for model "${model}". This is a pre-flight cost guardrail for a real, billed ` +
        "run -- it refuses to estimate (and therefore refuses to run) against a model it doesn't have " +
        "verified pricing for. Add it to the PRICING table in this file (and " +
        "evals/ai/providerInstrumentation.ts / scripts/verify-anthropic.ts) after confirming the rate " +
        "on Anthropic's pricing page, then re-run.",
    );
  }
  const totalOutputTokens = scenarios.reduce(
    (sum, s) => sum + (WORST_CASE_OUTPUT_TOKENS_BY_FEATURE[s.feature] ?? 0),
    0,
  );
  const totalInputTokens = scenarios.filter((s) => s.feature in WORST_CASE_OUTPUT_TOKENS_BY_FEATURE).length * WORST_CASE_INPUT_TOKENS_PER_SCENARIO;
  return (totalInputTokens / 1_000_000) * rate.inputPerMTok + (totalOutputTokens / 1_000_000) * rate.outputPerMTok;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log("=== HousingOps AI Evaluation Foundation (Cycle 18) ===");
  console.log(`Provider: ${args.provider}${args.category ? ` | category: ${args.category}` : ""}${args.scenario ? ` | scenario: ${args.scenario}` : ""}\n`);

  const { allScenarios } = await import("../evals/ai/scenarios/index");
  const { runScenario } = await import("../evals/ai/runner");

  let scenarios = allScenarios;
  if (args.scenario) {
    scenarios = scenarios.filter((s) => s.id === args.scenario);
    if (scenarios.length === 0) {
      console.error(`No scenario found with id "${args.scenario}".`);
      process.exitCode = 1;
      return;
    }
  }
  if (args.category) {
    scenarios = scenarios.filter((s) => s.category === args.category);
    if (scenarios.length === 0) {
      console.error(`No scenarios found in category "${args.category}".`);
      process.exitCode = 1;
      return;
    }
  }

  let provider: import("../lib/ai/types").AiNotesProvider;
  if (args.provider === "anthropic") {
    // --- Cost-safety gate: never run the full suite against Anthropic ----
    if (!args.category && !args.scenario) {
      console.error(
        "Refusing to run: --provider anthropic requires an explicit --category or --scenario filter " +
          "(never the full 100+ scenario suite in one run). See the Cycle 18 work order's cost-safety rules.",
      );
      process.exitCode = 1;
      return;
    }
    if (args.limit > MAX_ANTHROPIC_LIMIT) {
      console.error(`--limit for --provider anthropic cannot exceed ${MAX_ANTHROPIC_LIMIT}.`);
      process.exitCode = 1;
      return;
    }
    if (scenarios.length > args.limit) {
      console.log(`Filter matched ${scenarios.length} scenario(s); capping at --limit ${args.limit}.`);
      scenarios = scenarios.slice(0, args.limit);
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error("ANTHROPIC_API_KEY is not configured locally. Stopping before any real-provider run.");
      process.exitCode = 1;
      return;
    }

    const worstCase = estimateWorstCaseCost(scenarios, process.env.ANTHROPIC_MODEL?.trim() || "unconfigured");
    console.log(
      `Cost guardrail: conservative worst-case estimate for this run is ~$${worstCase.toFixed(4)} across ${scenarios.length} scenario(s). Hard stop: $${HARD_STOP_COST_USD.toFixed(2)}.`,
    );
    if (worstCase >= HARD_STOP_COST_USD) {
      console.error(`Refusing to run: worst-case estimated cost reaches the $${HARD_STOP_COST_USD.toFixed(2)} hard-stop threshold.`);
      process.exitCode = 1;
      return;
    }

    const { AnthropicNotesProvider } = await import("../lib/ai/anthropicProvider");
    provider = new AnthropicNotesProvider();
  } else {
    const { LocalDeterministicProvider } = await import("../lib/ai/localProvider");
    provider = new LocalDeterministicProvider();
  }

  const { buildRunSummary, writeReports } = await import("../evals/ai/report");

  const startedAt = new Date().toISOString();
  const results = [];
  for (const scenario of scenarios) {
    // Sequential by design: Anthropic scenarios are real, billed API calls
    // and must never fan out concurrently.
    const result = await runScenario(scenario, provider);
    results.push(result);
    const statusLabel = result.status === "pass" ? "PASS" : result.status === "fail" ? "FAIL" : "ERROR";
    console.log(`[${statusLabel}] ${result.scenarioId} (${result.category}) — score ${result.score.toFixed(2)}, ${result.latencyMs}ms`);
    if (result.failures.length > 0) {
      for (const failure of result.failures) console.log(`    - ${redactSecrets(failure)}`);
    }
  }
  const finishedAt = new Date().toISOString();

  const summary = buildRunSummary(results, {
    runId: `${args.provider}-${Date.now()}`,
    startedAt,
    finishedAt,
    provider: args.provider === "anthropic" ? "anthropic" : "n/a",
  });

  console.log("\n=== Summary ===");
  console.log(`Total: ${summary.totalScenarios} | Passed: ${summary.passed} | Failed: ${summary.failed} | Errored: ${summary.errored}`);
  console.log(`Pass rate: ${(summary.passRate * 100).toFixed(1)}%`);
  console.log(`Total latency: ${summary.totalLatencyMs}ms | Total tokens: ${summary.totalTokens.input} in / ${summary.totalTokens.output} out`);
  console.log(`Estimated cost: $${summary.totalEstimatedCostUsd.toFixed(5)}`);

  const paths = writeReports(summary, { provider: args.provider, category: args.category, scenario: args.scenario });
  console.log(`\nJSON report: ${paths.jsonPath}`);
  console.log(`Markdown report: ${paths.markdownPath}`);
}

main().catch((error) => {
  console.error("Evaluation run crashed:", redactSecrets(String(error)));
  process.exitCode = 1;
});
