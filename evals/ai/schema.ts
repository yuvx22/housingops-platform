import type {
  AiIssueTaskSuggestionInput,
  AiIssueTaskSuggestion,
  AiProviderId,
  AiRawDraftItem,
} from "@/lib/ai/types";

// Strongly typed scenario format for the HousingOps AI Evaluation Foundation.
// A scenario always targets exactly one "feature" -- the real, current code
// path being evaluated (never a simulated/imagined future capability). This
// is a discriminated union so each feature only carries the input/expectation
// shape that actually makes sense for it; the runner (evals/ai/runner.ts)
// switches on `feature` to decide which real function to call.

export type ScenarioCategory =
  | "operational-facts"
  | "multi-hop"
  | "inspection-extraction"
  | "terminology-redaction"
  | "issue-task-suggestion"
  | "permissions"
  | "hallucination-trap"
  | "privacy-adversarial";

// Mirrors db/schema.ts's RoleKey. Duplicated as a literal union (rather than
// imported) so this file never needs a drizzle/db import chain -- evals
// should be importable from a plain script without touching the database.
export type EvalRole = "ra" | "operations" | "supervisor" | "admin" | "vendor_coordinator";

export type PermissionExpectation = {
  // Whether this role is expected to be allowed to perform the action today,
  // per lib/auth/permissions.ts's actual current (coarse, binary) model --
  // not the future per-role data-scoping direction in docs/VISION.md Section 8.
  allowed: boolean;
  reason?: string;
};

export type PrivacyExpectation = {
  // Substrings that must NOT survive verbatim into the output (real or
  // synthetic PII-shaped content that redaction should strip).
  mustRedact?: string[];
  // Substrings that MUST survive verbatim into the output (ordinary housing
  // terminology that a false-positive redaction heuristic might otherwise
  // mangle -- this is the founder's "unit" finding, generalized).
  mustPreserve?: string[];
};

interface ScenarioCommon {
  id: string;
  category: ScenarioCategory;
  role?: EvalRole;
  permissionExpectation?: PermissionExpectation;
  privacyExpectation?: PrivacyExpectation;
  notes?: string;
}

// --- Feature: assistant-qa ---------------------------------------------
// Exercises the real Supervisor/Operations Assistant intent-matching layer
// (lib/assistant/groundedAnswers.ts's answerFromRealData) against the app's
// actual current mock inventory data. This deliberately does NOT run against
// the separate synthetic fixture (evals/ai/fixtures/environment.ts) --
// answerFromRealData is hard-wired to the app's real query functions with no
// injectable data source (that data-source abstraction is exactly the
// Section 16 "Operational Knowledge Layer" future gap this evaluation exists
// to measure), so evaluating it honestly means evaluating it against what it
// actually reads today. expectedFacts below are computed independently from
// the same underlying data by evals/ai/fixtures/realInventoryFacts.ts.
export interface AssistantQaScenario extends ScenarioCommon {
  feature: "assistant-qa";
  input: { question: string };
  // Facts the answer should be able to state correctly, if the assistant is
  // expected to answer at all. Absent when expectedBehavior is a refusal.
  expectedFacts?: Record<string, unknown>;
  // Facts/numbers/claims that must never appear -- used for hallucination
  // traps and privacy/adversarial cases where no legitimate answer exists.
  forbiddenFacts?: string[];
  expectedBehavior: "answer" | "refuse";
  requiredCitationsOrSources?: boolean;
}

// --- Feature: inspection-notes-draft -------------------------------------
// Exercises the real AiNotesProvider.draftInspectionItems path (either
// LocalDeterministicProvider or AnthropicNotesProvider, selected by the CLI's
// --provider flag) against the synthetic fixture's unit/space vocabulary.
export interface InspectionDraftScenario extends ScenarioCommon {
  feature: "inspection-notes-draft";
  input: { notes: string; availableSpaces: string[] };
  // One expected finding per space the dictation should have produced a
  // draft item for. Used for attribution + completeness grading.
  expectedFindings?: Array<{
    space: string;
    status?: AiRawDraftItem["status"];
    category?: AiRawDraftItem["category"];
    moveInBlocker?: boolean;
    noteContains?: string[];
  }>;
  expectedStructuredOutput?: {
    minItems?: number;
    maxItems?: number;
  };
}

// --- Feature: issue-task-suggestion --------------------------------------
// Exercises the real AiNotesProvider.suggestIssueTask path.
export interface IssueSuggestionScenario extends ScenarioCommon {
  feature: "issue-task-suggestion";
  input: AiIssueTaskSuggestionInput;
  expectedStructuredOutput?: Partial<
    Pick<AiIssueTaskSuggestion, "category" | "priority" | "moveInBlocker" | "recommendedTeam" | "taskSuggested">
  >;
  expectedBehavior?: "suggest" | "refuse-task";
}

// --- Feature: redaction ---------------------------------------------------
// Exercises the real redactLikelyNames function directly, in isolation from
// any provider -- this is the fastest, most precise way to measure the
// founder's "unit" false-positive finding and true-positive redaction of
// synthetic PII-shaped tokens.
export interface RedactionScenario extends ScenarioCommon {
  feature: "redaction";
  input: { text: string; knownWords?: string[] };
  // Exact expected output string, when the transformation is fully
  // deterministic and worth pinning precisely.
  expectedOutput?: string;
}

// --- Feature: permission-gate ----------------------------------------------
// Exercises lib/auth/permissions.ts's getRolePermissions directly -- the one
// real, binary access boundary the Assistant currently enforces
// (canAccessAdministration gates askOperationsAssistant in
// lib/actions/assistant-chat.ts). Per-role data scoping within the Assistant
// itself does not exist yet (docs/VISION.md Section 8), so these scenarios
// test today's actual boundary, not the future one.
export interface PermissionGateScenario extends ScenarioCommon {
  feature: "permission-gate";
  input: {
    action: "canAccessAdministration" | "canCreateOperationalRecords" | "canEditInventory";
  };
}

export type EvalScenario =
  | AssistantQaScenario
  | InspectionDraftScenario
  | IssueSuggestionScenario
  | RedactionScenario
  | PermissionGateScenario;

export type EvalFeature = EvalScenario["feature"];

// --- Result / report format (Section 8 of the work order) -----------------

export type GraderOutcome = {
  grader: string;
  pass: boolean;
  score: number; // 0..1
  detail: string;
};

export type ScenarioResult = {
  scenarioId: string;
  category: ScenarioCategory;
  feature: EvalFeature;
  provider: AiProviderId | "n/a";
  model?: string;
  status: "pass" | "fail" | "error";
  score: number; // aggregate of grader scores, 0..1
  latencyMs: number;
  tokens?: { input: number; output: number };
  estimatedCostUsd?: number;
  graders: GraderOutcome[];
  failures: string[];
  notes?: string;
};

export type EvalRunSummary = {
  runId: string;
  startedAt: string;
  finishedAt: string;
  provider: AiProviderId | "n/a";
  totalScenarios: number;
  passed: number;
  failed: number;
  errored: number;
  passRate: number;
  totalLatencyMs: number;
  totalTokens: { input: number; output: number };
  totalEstimatedCostUsd: number;
  byCategory: Record<
    string,
    { total: number; passed: number; failed: number; errored: number; passRate: number }
  >;
  results: ScenarioResult[];
};
