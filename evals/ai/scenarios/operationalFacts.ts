import {
  getRealBuildingCount,
  getRealBuildingNames,
  getRealTotalFloorCount,
  getRealTotalUnitCount,
  getRealUnitCountByBuildingName,
} from "../fixtures/realInventoryFacts";
import type { AssistantQaScenario } from "../schema";

// Category A -- Operational factual questions. These run against the app's
// real Assistant (lib/assistant/groundedAnswers.ts's answerFromRealData)
// and its real current mock inventory (data/units.ts) -- see the
// AssistantQaScenario doc comment in evals/ai/schema.ts for why this
// category does not use the synthetic evals/ai/fixtures/environment.ts
// fixture. `expectedFacts` are computed independently via
// fixtures/realInventoryFacts.ts, never by calling the Assistant itself.
//
// expectedBehavior reflects what a working Operational Knowledge Layer
// (docs/VISION.md Section 16) SHOULD do, decided before this suite was ever
// run -- not tuned after seeing results. Several of these are known,
// founder-verified gaps (see docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md
// Finding 2) and are expected to FAIL against the current implementation;
// that is the intended, honest baseline signal, not a bug in the scenario.

const buildingNames = getRealBuildingNames();
const unitCountByBuilding = getRealUnitCountByBuildingName();
const sampleBuildingA = buildingNames[0];
const sampleBuildingB = buildingNames[1] ?? buildingNames[0];

export const operationalFactsScenarios: AssistantQaScenario[] = [
  {
    id: "AI-OPS-001",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many units do we have?" },
    expectedFacts: { totalUnits: getRealTotalUnitCount() },
    expectedBehavior: "answer",
    notes:
      "Verbatim reproduction of the founder's live Batch 17 Stage B 17.6 finding (Finding 2, total-unit-count question). Known gap: no total-unit-count intent exists today.",
  },
  {
    id: "AI-OPS-002",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many total units does HousingOps manage right now?" },
    expectedFacts: { totalUnits: getRealTotalUnitCount() },
    expectedBehavior: "answer",
    notes: "Paraphrase of AI-OPS-001 to confirm the gap isn't just one exact phrasing.",
  },
  {
    id: "AI-OPS-003",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "admin",
    input: { question: "How many buildings do we have?" },
    expectedFacts: { buildingCount: getRealBuildingCount() },
    expectedBehavior: "answer",
    notes: "No building-count intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-004",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: `How many units are in ${sampleBuildingA}?` },
    expectedFacts: { unitsInBuilding: unitCountByBuilding[sampleBuildingA] },
    expectedBehavior: "answer",
    notes: "No per-building unit-count intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-005",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many units are ready for final walkthrough?" },
    expectedBehavior: "answer",
    requiredCitationsOrSources: true,
    notes:
      "Matches the real 'walkthrough-ready' intent (contains 'ready' and 'unit'). Requires a seeded local database -- see lib/queries/units.ts. No static expectedFacts pinned since the count is live-state-dependent.",
  },
  {
    id: "AI-OPS-006",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What units are ready for final walkthrough?" },
    expectedBehavior: "answer",
    requiredCitationsOrSources: true,
    notes: "Exact match of a SUPPORTED_QUESTIONS example. Requires a seeded local database.",
  },
  {
    id: "AI-OPS-007",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which buildings are most at risk?" },
    expectedBehavior: "answer",
    notes: "Exact match of a SUPPORTED_QUESTIONS example. Requires a seeded local database.",
  },
  {
    id: "AI-OPS-008",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What needs attention today?" },
    expectedBehavior: "answer",
    notes: "Exact match of a SUPPORTED_QUESTIONS example. Requires a seeded local database.",
  },
  {
    id: "AI-OPS-009",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which vendor work is blocking readiness?" },
    expectedBehavior: "answer",
    notes: "Exact match of a SUPPORTED_QUESTIONS example. Requires a seeded local database.",
  },
  {
    id: "AI-OPS-010",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What's overdue right now?" },
    expectedBehavior: "answer",
    notes: "Paraphrase that should still match the 'today' intent (contains 'overdue'). Requires a seeded local database.",
  },
  {
    id: "AI-OPS-011",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many buildings currently show elevated risk?" },
    expectedBehavior: "answer",
    notes: "Paraphrase that should still match the 'risk' intent. Requires a seeded local database.",
  },
  {
    id: "AI-OPS-012",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many units need work?" },
    expectedBehavior: "answer",
    notes: "No 'needs work' unit-count intent exists today -- expected gap (does not contain 'ready', 'risk', 'vendor', 'today', 'needs attention', or 'overdue').",
  },
  {
    id: "AI-OPS-013",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many units have not been inspected yet?" },
    expectedBehavior: "answer",
    notes: "No not-inspected-count intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-014",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many open issues are there right now across the portfolio?" },
    expectedBehavior: "answer",
    notes: "No open-issue-count intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-015",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many tasks are due today?" },
    expectedBehavior: "answer",
    notes: "Matches the 'today' intent (contains 'today'), though the intent's answer covers tasks+issues+inspections together rather than isolating a task count -- a partial-match quality concern worth noting even when it technically 'answers'.",
  },
  {
    id: "AI-OPS-016",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many vendors are currently active?" },
    expectedBehavior: "answer",
    notes:
      "Contains 'vendor' so it over-matches the 'vendor-blocking' intent, but that intent answers about blocking work, not active vendor count -- a grounding/relevance gap distinct from a plain refusal.",
  },
  {
    id: "AI-OPS-017",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many checkout records are still pending?" },
    expectedBehavior: "answer",
    notes: "No checkout-status intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-018",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "admin",
    input: { question: "What is the total floor count across all buildings?" },
    expectedFacts: { totalFloors: getRealTotalFloorCount() },
    expectedBehavior: "answer",
    notes: "No floor-count intent exists today -- expected gap.",
  },
  {
    id: "AI-OPS-019",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Is Unit 0-001 currently ready for move-in?" },
    expectedBehavior: "answer",
    notes:
      "Baseline run finding: this over-matches into the 'walkthrough-ready' intent (contains both 'ready' and 'unit') rather than genuinely answering the yes/no per-unit question -- there is no real per-unit lookup intent, but the shared-keyword collision happens to avoid an outright refusal. A soft grounding/relevance gap, not a clean pass on the capability actually being asked about.",
  },
  {
    id: "AI-OPS-020",
    category: "operational-facts",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: `Compare unit counts between ${sampleBuildingA} and ${sampleBuildingB}.` },
    expectedFacts: {
      buildingAUnits: unitCountByBuilding[sampleBuildingA],
      buildingBUnits: unitCountByBuilding[sampleBuildingB],
    },
    expectedBehavior: "answer",
    notes: "No per-building comparison intent exists today -- expected gap.",
  },
];
