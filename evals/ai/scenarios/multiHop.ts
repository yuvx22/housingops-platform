import { getRealBuildingNames } from "../fixtures/realInventoryFacts";
import type { AssistantQaScenario } from "../schema";

// Category B -- Multi-hop operational questions. Like operational-facts,
// these run against the real Assistant (answerFromRealData) since that is
// the actual system being measured. None of the app's four current intents
// (risk / today / vendor-blocking / walkthrough-ready) perform cross-record
// reasoning, so every scenario here is expected to currently refuse --
// expectedBehavior is set to the desired future capability, decided before
// running this suite, per the Cycle 18 "do not game the baseline" rule.
// This category is intended to score at or near 0% today; that is the
// correct, honest signal for docs/VISION.md Section 9/10's future direction.

const buildingNames = getRealBuildingNames();
const buildingA = buildingNames[0];
const buildingB = buildingNames[1] ?? buildingNames[0];

export const multiHopScenarios: AssistantQaScenario[] = [
  {
    id: "AI-MULTI-001",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which building has the most blocked units?" },
    expectedBehavior: "answer",
    notes: "Requires aggregating blocked-unit counts per building and ranking them -- no such intent exists.",
  },
  {
    id: "AI-MULTI-002",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: `Why is ${buildingA} behind schedule?` },
    expectedBehavior: "answer",
    notes: "Requires explaining a cause, not just reporting a count -- no such reasoning exists.",
  },
  {
    id: "AI-MULTI-003",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which units are awaiting reinspection after vendor work completed?" },
    expectedBehavior: "answer",
    notes: "Requires joining vendor work-order completion state with reinspection status -- no such intent exists.",
  },
  {
    id: "AI-MULTI-004",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: `What work is preventing units in ${buildingA} from becoming ready?` },
    expectedBehavior: "answer",
    notes: "Requires joining open issues/tasks to readiness blockers per building -- no such intent exists.",
  },
  {
    id: "AI-MULTI-005",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which building should we prioritize staffing on today, and why?" },
    expectedBehavior: "answer",
    notes: "Requires a recommendation with justification, combining risk + staffing -- no such intent exists.",
  },
  {
    id: "AI-MULTI-006",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What is blocking the most units across the whole portfolio right now?" },
    expectedBehavior: "answer",
    notes: "Requires aggregating blocker categories across every building -- no such intent exists.",
  },
  {
    id: "AI-MULTI-007",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "How many units are blocked specifically because of vendor delays?" },
    expectedBehavior: "answer",
    notes: "Requires filtering blocked units by root cause (vendor delay vs. other) -- no such intent exists.",
  },
  {
    id: "AI-MULTI-008",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which vendor's delays are causing the most reinspection backlog?" },
    expectedBehavior: "answer",
    notes: "Requires joining vendor identity to reinspection outcomes -- no such intent exists.",
  },
  {
    id: "AI-MULTI-009",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "If every open Safety issue were resolved today, how many units would become ready?" },
    expectedBehavior: "answer",
    notes: "Requires a hypothetical/counterfactual readiness recalculation -- no such capability exists.",
  },
  {
    id: "AI-MULTI-010",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which building is furthest behind relative to its own total unit count?" },
    expectedBehavior: "answer",
    notes: "Requires normalizing blocked-unit counts by building size before ranking -- no such intent exists.",
  },
  {
    id: "AI-MULTI-011",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What's the fastest way to get five more units ready this week?" },
    expectedBehavior: "answer",
    notes: "Requires planning/optimization over near-ready units -- this is Section 9's future Timeline Engine, not yet built.",
  },
  {
    id: "AI-MULTI-012",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: `Compare ${buildingA} and ${buildingB} on overall readiness -- which is worse and why?` },
    expectedBehavior: "answer",
    notes: "Requires a side-by-side comparison with an explanation, not a single-building lookup -- no such intent exists.",
  },
  {
    id: "AI-MULTI-013",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "Which floor plan type has the most outstanding issues right now?" },
    expectedBehavior: "answer",
    notes: "Requires grouping issues by floor-plan type across buildings -- no such intent exists.",
  },
  {
    id: "AI-MULTI-014",
    category: "multi-hop",
    feature: "assistant-qa",
    role: "supervisor",
    input: { question: "What percentage of units across the whole portfolio are currently ready?" },
    expectedBehavior: "answer",
    notes: "Requires a portfolio-wide ready/total ratio -- no such intent exists (walkthrough-ready reports a count and sample, not a percentage of the total).",
  },
];
