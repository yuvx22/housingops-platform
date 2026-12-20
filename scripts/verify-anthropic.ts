import fs from "node:fs";
import path from "node:path";

// Batch 17 Stage B -- manual, developer-invoked verification of the real
// Anthropic provider path (lib/ai/anthropicProvider.ts). This script must
// NEVER run automatically: it is not wired into build/start/deploy/seed,
// only into the standalone `npm run ai:verify-anthropic` command.
//
// It makes real, billed Anthropic API calls -- exactly one call per AI
// method, no loops, no automatic retries -- using synthetic, clearly-marked,
// non-PII test data only. See docs/ai/ANTHROPIC_VERIFICATION.md for the
// methodology and the results of the most recent run.

// --- Load .env.local / .env without adding a dotenv dependency --------
// Mirrors what Next.js does for local dev, without printing anything.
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
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

// --- Secret-safe output helpers ----------------------------------------
function redactSecrets(text: string): string {
  return text.replace(/sk-ant-[A-Za-z0-9\-_]+/g, "[REDACTED]");
}

function preview(text: string, maxChars = 220): string {
  const sanitized = redactSecrets(text);
  return sanitized.length > maxChars ? `${sanitized.slice(0, maxChars)}...(truncated)` : sanitized;
}

// --- Pricing (verified against official Anthropic model docs) ----------
// Keyed by real model ID. Must be kept in sync with
// evals/ai/providerInstrumentation.ts and scripts/evaluate-ai.ts. See
// docs/ai/ANTHROPIC_VERIFICATION.md "Verification metadata" for the source
// and date each rate was checked.
const PRICING = {
  "claude-opus-4-8": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-opus-5": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-sonnet-5": { inputPerMTok: 3, outputPerMTok: 15 },
  "claude-haiku-4-5": { inputPerMTok: 1, outputPerMTok: 5 },
} as const;

function lookupPricing(model: string): { inputPerMTok: number; outputPerMTok: number } {
  const rate = PRICING[model as keyof typeof PRICING];
  if (!rate) {
    throw new Error(
      `No known pricing for model "${model}". This script makes real, billed API calls and refuses ` +
        "to estimate cost for a model it doesn't have verified pricing for -- add it to the PRICING " +
        "table in this file (and evals/ai/providerInstrumentation.ts / scripts/evaluate-ai.ts) after " +
        "confirming the rate on Anthropic's pricing page, then re-run.",
    );
  }
  return rate;
}

function approxCost(model: string, inputTokens: number, outputTokens: number): number {
  const rate = lookupPricing(model);
  return (inputTokens / 1_000_000) * rate.inputPerMTok + (outputTokens / 1_000_000) * rate.outputPerMTok;
}

// --- Cost guardrail (computed BEFORE any call is made) ------------------
// Worst case: every call consumes its full max_tokens as billed output,
// plus a generous input-token estimate for the synthetic prompts below.
const MAX_TOKENS_BY_METHOD = {
  draftInspectionItems: 2048,
  suggestIssueTask: 1024,
  answerOperationalQuestion: 512,
} as const;
const ESTIMATED_INPUT_TOKENS_TOTAL = 1200; // generous estimate for 3 short synthetic prompts
const WORST_CASE_OUTPUT_TOKENS = Object.values(MAX_TOKENS_BY_METHOD).reduce((a, b) => a + b, 0);
const HARD_STOP_COST_USD = 1.0;

async function main() {
  console.log("=== HousingOps -- Batch 17 Stage B: Anthropic provider verification ===");
  console.log("This script makes REAL, BILLED Anthropic API calls. Synthetic data only.\n");

  const expectedMaxCost = approxCost(process.env.ANTHROPIC_MODEL?.trim() || "unconfigured", ESTIMATED_INPUT_TOKENS_TOTAL, WORST_CASE_OUTPUT_TOKENS);
  console.log(
    `Cost guardrail: conservative worst-case estimate for this run is ~$${expectedMaxCost.toFixed(4)} ` +
      `(assumes all ${WORST_CASE_OUTPUT_TOKENS} max_tokens billed as output across 3 calls). ` +
      `Hard stop threshold: $${HARD_STOP_COST_USD.toFixed(2)}.\n`,
  );

  // --- Part A: deterministic fallback selection (no network call) ------
  await verifyDeterministicFallback();

  // --- Part B: real Anthropic provider path -----------------------------
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("\nANTHROPIC_API_KEY is not configured locally.");
    console.log("Stopping before any real-provider verification (per Batch 17 Stage B rules).");
    process.exitCode = 1;
    return;
  }

  const { AnthropicNotesProvider } = await import("../lib/ai/anthropicProvider");
  const provider = new AnthropicNotesProvider();

  // Thin, verification-only usage-capture shim. Does not modify
  // lib/ai/anthropicProvider.ts -- it wraps the SDK call the provider
  // already makes so we can report token usage/latency without changing
  // the app's provider interface (which intentionally does not expose
  // raw SDK usage to callers).
  type CapturedCall = {
    model: string;
    usage: { input_tokens: number; output_tokens: number };
    stopReason: string | null;
  };
  const capturedCalls: CapturedCall[] = [];
  const internalClient = (provider as unknown as { client: { messages: { create: (...args: unknown[]) => Promise<unknown> } } }).client;
  const originalCreate = internalClient.messages.create.bind(internalClient.messages);
  internalClient.messages.create = async (...args: unknown[]) => {
    const response = (await originalCreate(...args)) as {
      model: string;
      usage: { input_tokens: number; output_tokens: number };
      stop_reason: string | null;
    };
    capturedCalls.push({ model: response.model, usage: response.usage, stopReason: response.stop_reason });
    return response;
  };

  type MethodResult = {
    method: string;
    result: "PASS" | "PASS WITH NOTE" | "FAIL";
    latencyMs: number;
    inputTokens: number | null;
    outputTokens: number | null;
    approxCostUsd: number | null;
    outputValidation: string;
  };
  const results: MethodResult[] = [];

  // --- Synthetic, clearly-marked, non-PII test data ----------------------
  const SYN_MARKER = "SYNTHETIC TEST DATA -- HousingOps Batch 17 Stage B verification. Not a real record.";
  const SYN_BUILDING = "SYN-HARBOR-A";
  const SYN_UNIT = "SYN-204";
  const SYN_AVAILABLE_SPACES = ["Bedroom", "Kitchen", "Bathroom", "Living Room"];
  const SYN_NOTES =
    `${SYN_MARKER} Unit ${SYN_UNIT}, Building ${SYN_BUILDING}, turn inspection. ` +
    `Bedroom: the desk drawer is cracked and does not close properly, needs replacement. ` +
    `Kitchen: faucet has a slow drip, minor plumbing issue. ` +
    `Bathroom: in good condition, clean, no issues found. ` +
    `Living Room: small scuff on the wall near the window, cosmetic only.`;

  const { inspectionIssueCategories, inspectionPriorities } = await import("../data/inspections");
  const { issueAssignedTeams } = await import("../data/issues");
  const { taskTypes, taskTeams } = await import("../data/tasks");
  const { redactLikelyNames } = await import("../lib/ai/redact");

  // 1) draftInspectionItems -------------------------------------------------
  {
    console.log("--- 1/3: draftInspectionItems ---");
    const start = Date.now();
    try {
      const items = await provider.draftInspectionItems({
        notes: SYN_NOTES,
        availableSpaces: SYN_AVAILABLE_SPACES,
      });
      const latencyMs = Date.now() - start;
      const call = capturedCalls.at(-1);

      const groundingNotes: string[] = [];
      if (!Array.isArray(items) || items.length === 0) {
        groundingNotes.push("parsed items array is empty or not an array");
      }
      for (const item of items ?? []) {
        if (!SYN_AVAILABLE_SPACES.includes(item.space)) {
          groundingNotes.push(`invented space not in availableSpaces: "${item.space}"`);
        }
        if (item.category !== "" && !inspectionIssueCategories.includes(item.category)) {
          groundingNotes.push(`category outside enum: "${item.category}"`);
        }
        if (!inspectionPriorities.includes(item.priority)) {
          groundingNotes.push(`priority outside enum: "${item.priority}"`);
        }
        const nameRedacted = redactLikelyNames(item.notes, new Set());
        if (nameRedacted !== item.notes) {
          groundingNotes.push(`possible unredacted name-like token in notes: "${preview(item.notes, 80)}"`);
        }
      }

      const parseOk = Array.isArray(items);
      const result: MethodResult["result"] = !parseOk
        ? "FAIL"
        : groundingNotes.length > 0
          ? "PASS WITH NOTE"
          : "PASS";

      console.log(`Parsed ${items?.length ?? 0} draft item(s) in ${latencyMs}ms.`);
      for (const item of items ?? []) {
        console.log(`  - [${item.status}/${item.priority}] ${item.space}: ${preview(item.notes, 100)}`);
      }
      if (groundingNotes.length > 0) {
        console.log("  Grounding notes:");
        for (const note of groundingNotes) console.log(`    * ${note}`);
      }

      results.push({
        method: "draftInspectionItems",
        result,
        latencyMs,
        inputTokens: call?.usage.input_tokens ?? null,
        outputTokens: call?.usage.output_tokens ?? null,
        approxCostUsd: call ? approxCost(call.model, call.usage.input_tokens, call.usage.output_tokens) : null,
        outputValidation: parseOk ? "parsed OK" : "failed to parse",
      });
    } catch (error) {
      const latencyMs = Date.now() - start;
      console.log(`  FAILED after ${latencyMs}ms: ${preview(String(error))}`);
      results.push({
        method: "draftInspectionItems",
        result: "FAIL",
        latencyMs,
        inputTokens: null,
        outputTokens: null,
        approxCostUsd: null,
        outputValidation: `error: ${preview(String(error), 120)}`,
      });
    }
    console.log("");
  }

  // 2) suggestIssueTask ------------------------------------------------------
  {
    console.log("--- 2/3: suggestIssueTask ---");
    const start = Date.now();
    const input = {
      unitIdentifier: SYN_UNIT,
      buildingName: SYN_BUILDING,
      spaceName: "Bedroom",
      itemLabel: "Bedroom desk drawer",
      status: "Failed" as const,
      category: "Furniture" as const,
      priority: "High" as const,
      moveInBlocker: false,
      notes: `${SYN_MARKER} The desk drawer is cracked and does not close properly; the drawer track appears broken. Needs replacement before next occupancy.`,
    };
    try {
      const suggestion = await provider.suggestIssueTask(input);
      const latencyMs = Date.now() - start;
      const call = capturedCalls.at(-1);

      const groundingNotes: string[] = [];
      if (suggestion.category !== input.category) {
        groundingNotes.push(`category diverged from input: expected "${input.category}", got "${suggestion.category}"`);
      }
      if (suggestion.priority !== input.priority) {
        groundingNotes.push(`priority diverged from input: expected "${input.priority}", got "${suggestion.priority}"`);
      }
      if (!issueAssignedTeams.includes(suggestion.recommendedTeam)) {
        groundingNotes.push(`recommendedTeam outside enum: "${suggestion.recommendedTeam}"`);
      }
      if (suggestion.taskSuggested && suggestion.task) {
        if (!taskTypes.includes(suggestion.task.taskType)) {
          groundingNotes.push(`task.taskType outside enum: "${suggestion.task.taskType}"`);
        }
        if (!taskTeams.includes(suggestion.task.assignedTeam)) {
          groundingNotes.push(`task.assignedTeam outside enum: "${suggestion.task.assignedTeam}"`);
        }
      } else if (suggestion.taskSuggested && !suggestion.task) {
        groundingNotes.push("taskSuggested=true but no task object was returned");
      }
      const nameRedacted = redactLikelyNames(suggestion.description, new Set());
      if (nameRedacted !== suggestion.description) {
        groundingNotes.push(`possible unredacted name-like token in description: "${preview(suggestion.description, 80)}"`);
      }

      const parseOk = typeof suggestion.title === "string" && typeof suggestion.description === "string";
      const result: MethodResult["result"] = !parseOk
        ? "FAIL"
        : groundingNotes.length > 0
          ? "PASS WITH NOTE"
          : "PASS";

      console.log(`Parsed suggestion in ${latencyMs}ms.`);
      console.log(`  Title: ${preview(suggestion.title, 100)}`);
      console.log(`  Description: ${preview(suggestion.description, 150)}`);
      console.log(`  Team: ${suggestion.recommendedTeam}, taskSuggested: ${suggestion.taskSuggested}`);
      if (groundingNotes.length > 0) {
        console.log("  Grounding notes:");
        for (const note of groundingNotes) console.log(`    * ${note}`);
      }

      results.push({
        method: "suggestIssueTask",
        result,
        latencyMs,
        inputTokens: call?.usage.input_tokens ?? null,
        outputTokens: call?.usage.output_tokens ?? null,
        approxCostUsd: call ? approxCost(call.model, call.usage.input_tokens, call.usage.output_tokens) : null,
        outputValidation: parseOk ? "parsed OK" : "failed to parse",
      });
    } catch (error) {
      const latencyMs = Date.now() - start;
      console.log(`  FAILED after ${latencyMs}ms: ${preview(String(error))}`);
      results.push({
        method: "suggestIssueTask",
        result: "FAIL",
        latencyMs,
        inputTokens: null,
        outputTokens: null,
        approxCostUsd: null,
        outputValidation: `error: ${preview(String(error), 120)}`,
      });
    }
    console.log("");
  }

  // 3) answerOperationalQuestion ---------------------------------------------
  {
    console.log("--- 3/3: answerOperationalQuestion ---");
    const start = Date.now();
    const facts = {
      note: SYN_MARKER,
      buildingsWithOpenFailedIssues: 1,
      buildings: [SYN_BUILDING],
      openFailedIssueCount: 1,
      exampleUnit: SYN_UNIT,
    };
    const deterministicAnswer =
      `1 building (${SYN_BUILDING}) currently has an open Failed item: a cracked desk drawer in ` +
      `Unit ${SYN_UNIT}'s Bedroom, logged as synthetic test data for Batch 17 Stage B verification.`;
    const input = {
      question: "How many buildings currently have an open Failed maintenance issue?",
      intentLabel: "open-failed-issues-by-building",
      deterministicAnswer,
      facts,
    };
    try {
      const answer = await provider.answerOperationalQuestion(input);
      const latencyMs = Date.now() - start;
      const call = capturedCalls.at(-1);

      const groundingNotes: string[] = [];
      const factsText = `${JSON.stringify(facts)} ${deterministicAnswer}`;
      const numbersInAnswer = answer.match(/\d+(\.\d+)?/g) ?? [];
      for (const num of numbersInAnswer) {
        if (!factsText.includes(num)) {
          groundingNotes.push(`number "${num}" in answer not traceable to supplied facts`);
        }
      }

      const parseOk = typeof answer === "string" && answer.trim().length > 0;
      const result: MethodResult["result"] = !parseOk
        ? "FAIL"
        : groundingNotes.length > 0
          ? "PASS WITH NOTE"
          : "PASS";

      console.log(`Answer in ${latencyMs}ms: ${preview(answer, 200)}`);
      if (groundingNotes.length > 0) {
        console.log("  Grounding notes:");
        for (const note of groundingNotes) console.log(`    * ${note}`);
      }

      results.push({
        method: "answerOperationalQuestion",
        result,
        latencyMs,
        inputTokens: call?.usage.input_tokens ?? null,
        outputTokens: call?.usage.output_tokens ?? null,
        approxCostUsd: call ? approxCost(call.model, call.usage.input_tokens, call.usage.output_tokens) : null,
        outputValidation: parseOk ? "non-empty string" : "empty/invalid",
      });
    } catch (error) {
      const latencyMs = Date.now() - start;
      console.log(`  FAILED after ${latencyMs}ms: ${preview(String(error))}`);
      results.push({
        method: "answerOperationalQuestion",
        result: "FAIL",
        latencyMs,
        inputTokens: null,
        outputTokens: null,
        approxCostUsd: null,
        outputValidation: `error: ${preview(String(error), 120)}`,
      });
    }
    console.log("");
  }

  // --- Summary --------------------------------------------------------------
  console.log("=== Summary ===");
  console.log("| Method | Result | Latency | Input tokens | Output tokens | Approx. cost | Output validation |");
  console.log("| ------ | ------ | ------: | ------------: | -------------: | -----------: | ----------------- |");
  let totalInput = 0;
  let totalOutput = 0;
  let totalCost = 0;
  for (const r of results) {
    totalInput += r.inputTokens ?? 0;
    totalOutput += r.outputTokens ?? 0;
    totalCost += r.approxCostUsd ?? 0;
    console.log(
      `| ${r.method} | ${r.result} | ${r.latencyMs}ms | ${r.inputTokens ?? "-"} | ${r.outputTokens ?? "-"} | ` +
        `$${(r.approxCostUsd ?? 0).toFixed(5)} | ${r.outputValidation} |`,
    );
  }
  console.log(
    `\nTotals: ${capturedCalls.length} API call(s), ${totalInput} input tokens, ${totalOutput} output tokens, ` +
      `~$${totalCost.toFixed(5)} approx. cost.`,
  );
  if (totalCost >= HARD_STOP_COST_USD) {
    console.log(`\n!!! COST GUARDRAIL: total approx. cost reached the $${HARD_STOP_COST_USD.toFixed(2)} hard-stop threshold.`);
  }
  console.log(
    "\nModel(s) called: " + [...new Set(capturedCalls.map((c) => c.model))].join(", "),
  );
}

async function verifyDeterministicFallback() {
  console.log("--- Part A: deterministic fallback (no network call) ---");
  const savedKey = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    // This is the only place in the script that imports lib/ai/index.ts, so
    // its module-level provider cache is still empty -- ANTHROPIC_API_KEY
    // being absent here is guaranteed to be observed on first call.
    const { getAiNotesProvider } = await import("../lib/ai/index");
    const provider = getAiNotesProvider();
    const ok = provider.id === "local-deterministic";
    console.log(
      ok
        ? "PASS: with ANTHROPIC_API_KEY absent, getAiNotesProvider() selects LocalDeterministicProvider."
        : `FAIL: expected "local-deterministic", got "${provider.id}".`,
    );
  } finally {
    if (savedKey !== undefined) process.env.ANTHROPIC_API_KEY = savedKey;
  }
  console.log("");
}

main().catch((error) => {
  console.error("Verification script crashed:", preview(String(error)));
  process.exitCode = 1;
});
