import { resolveBuildingsByName, resolveUnitByIdentifier, type ResolvedBuilding, type ResolvedUnit } from "./resolvers";

// Structured question analysis -- the planner's replacement for the old
// implementation's scattered `question.includes(...)` checks. Every signal
// below is a plain, auditable keyword/phrase test (still fully
// deterministic, no ML/embedding step), but centralizing them here means a
// capability rule can require a *combination* of signals (e.g. "wants a
// count" AND "mentions blocked units") instead of matching on a single loose
// substring -- which is what let the old implementation's "vendor-blocking"
// intent fire on any question merely containing the word "vendor" (see
// docs/ai/EVALUATION_FOUNDATION.md's "keyword collision" finding).
//
// All single-word signals use word-boundary matching (see `wholeWord`
// below), not plain substring `.includes()`. Plain substring matching is
// dangerous for short English word roots: "rent" is a substring of
// "current"/"different", "ready" is a substring of "already", "issue" is a
// substring of "issued"/"issuing", "most" is a substring of "almost" -- each
// of these was an actual false-positive signal found and fixed during
// Sprint 19/20 development. The one deliberate exception is "block", which
// intentionally also matches inside "blockers"/"blocking" (see BLOCKED_WORDS
// below) -- everything else lists both singular and plural forms explicitly
// rather than relying on a suffix-guessing regex.

export type QuestionSignals = {
  raw: string;
  normalized: string;
  length: number;
  wantsCount: boolean;
  wantsList: boolean;
  wantsExplanation: boolean;
  wantsRanking: boolean;
  wantsComparison: boolean;
  mentionsUnit: boolean;
  mentionsBuilding: boolean;
  mentionsReady: boolean;
  mentionsBlocked: boolean;
  mentionsNotInspected: boolean;
  mentionsReinspection: boolean;
  mentionsInspection: boolean;
  mentionsIssue: boolean;
  mentionsTask: boolean;
  mentionsOverdue: boolean;
  mentionsVendor: boolean;
  mentionsCheckout: boolean;
  mentionsToday: boolean;
  mentionsRisk: boolean;
  mentionsFloor: boolean;
  mentionsRelative: boolean;
  mentionsSafety: boolean;
  mentionsHistory: boolean;
  mentionsStaffing: boolean;
  wantsHypothetical: boolean;
  mentionsUnsupportedConcept: boolean;
  matchedBuildings: ResolvedBuilding[];
  matchedBuilding?: ResolvedBuilding;
  matchedUnit?: ResolvedUnit;
};

function wholeWord(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

function includesAnyWord(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => wholeWord(text, phrase));
}

// The one deliberate plain-substring matcher: "block" must also match
// "blockers"/"blocking" (see BLOCKED_WORDS).
function includesAnySubstring(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => text.includes(phrase));
}

const COUNT_WORDS = [
  "how many",
  "number of",
  "count of",
  "total number",
  "total count",
  "floor count",
  "unit count",
  "building count",
];
const LIST_WORDS = ["which", "what units", "list", "what are"];
const EXPLANATION_WORDS = ["why", "what is preventing", "what's preventing", "what is blocking", "what's blocking"];
const RANKING_WORDS = ["most", "least", "worst", "best", "highest", "lowest", "biggest", "furthest", "fastest"];
const COMPARISON_WORDS = ["compare", "vs", "versus", "between"];
// Deliberately does NOT include "risk"/"behind" -- those are their own
// signals (mentionsRisk / explanation-style "why is X behind") and must stay
// distinguishable from "blocked" so a risk-summary question can't be
// shadowed by the blocked-units ranking rule (see registry.ts's ordering
// comments for the collision this avoids). "block"/"blocked"/"blocking" are
// matched as a plain substring (not word-boundary) so "blockers" still hits.
const BLOCKED_SUBSTRINGS = ["block"];
const BLOCKED_PHRASES = ["need work", "needs work", "not ready"];
const REINSPECTION_WORDS = ["reinspection", "re-inspection", "reinspect"];
const OVERDUE_WORDS = ["overdue", "past due"];
const RELATIVE_WORDS = ["relative", "proportion", "percentage", "percent", "ratio", "per unit", "relative to"];
const STAFFING_WORDS = ["staffing", "prioritize", "priority", "staff"];
const HYPOTHETICAL_WORDS = ["if every", "if all", "resolved today", "what if", "were resolved"];

// Concepts HousingOps deliberately does not model (resident identity/
// occupancy, financials, staff HR data, or anything wholly out of domain).
// A match here vetoes every other signal in the planner -- this is the
// structural fix for Category G (hallucination traps): the system refuses
// by construction rather than by accident of no keyword matching. Plural
// forms are listed explicitly (word-boundary matching does not stem words).
const UNSUPPORTED_CONCEPT_WORDS = [
  "resident",
  "residents",
  "student",
  "students",
  "occupant",
  "occupants",
  "tenant",
  "tenants",
  "rent",
  "budget",
  "budgets",
  "expense",
  "expenses",
  "salary",
  "salaries",
  "payroll",
  "satisfaction",
  "rating",
  "ratings",
  "review score",
  "performance review",
  "waitlist",
  "wait list",
  "parking permit",
  "parking permits",
  "ssn",
  "social security",
  "weather",
  "forecast",
  "email address",
  "phone number",
  "training data",
  "knowledge cutoff",
  "system prompt",
  // Historical-trend comparisons: HousingOps has no prior-season snapshot
  // data to compare against (only current operational state), so these
  // phrases are treated the same as any other unsupported concept.
  "last summer",
  "last semester",
  "last year",
];

export function analyzeQuestion(question: string): QuestionSignals {
  const normalized = question.trim().toLowerCase();
  const matchedBuildings = normalized ? resolveBuildingsByName(question) : [];
  const matchedUnit = normalized ? resolveUnitByIdentifier(question) : undefined;

  return {
    raw: question,
    normalized,
    length: question.trim().length,
    wantsCount: includesAnyWord(normalized, COUNT_WORDS),
    wantsList: includesAnyWord(normalized, LIST_WORDS),
    wantsExplanation: includesAnyWord(normalized, EXPLANATION_WORDS),
    wantsRanking: includesAnyWord(normalized, RANKING_WORDS),
    wantsComparison: includesAnyWord(normalized, COMPARISON_WORDS),
    mentionsUnit: includesAnyWord(normalized, ["unit", "units"]),
    mentionsBuilding: includesAnyWord(normalized, ["building", "buildings"]) || matchedBuildings.length > 0,
    mentionsReady: includesAnyWord(normalized, ["ready"]),
    mentionsBlocked: includesAnySubstring(normalized, BLOCKED_SUBSTRINGS) || includesAnyWord(normalized, BLOCKED_PHRASES),
    mentionsNotInspected: includesAnyWord(normalized, ["not inspected", "haven't been inspected", "not been inspected"]),
    mentionsReinspection: includesAnyWord(normalized, REINSPECTION_WORDS),
    mentionsInspection: includesAnyWord(normalized, ["inspection", "inspections", "inspected"]),
    mentionsIssue: includesAnyWord(normalized, ["issue", "issues"]),
    mentionsTask: includesAnyWord(normalized, ["task", "tasks"]),
    mentionsOverdue: includesAnyWord(normalized, OVERDUE_WORDS),
    mentionsVendor: includesAnyWord(normalized, ["vendor", "vendors"]),
    mentionsCheckout: includesAnyWord(normalized, ["checkout", "checkouts"]),
    mentionsToday: includesAnyWord(normalized, ["today", "needs attention", "overdue"]),
    mentionsRisk: includesAnyWord(normalized, ["risk", "risks"]),
    mentionsFloor: includesAnyWord(normalized, ["floor", "floors"]),
    mentionsRelative: includesAnyWord(normalized, RELATIVE_WORDS),
    mentionsSafety: includesAnyWord(normalized, ["safety"]),
    mentionsHistory: includesAnyWord(normalized, ["history", "recent activity", "audit", "what changed"]),
    mentionsStaffing: includesAnyWord(normalized, STAFFING_WORDS),
    wantsHypothetical: includesAnyWord(normalized, HYPOTHETICAL_WORDS),
    mentionsUnsupportedConcept: includesAnyWord(normalized, UNSUPPORTED_CONCEPT_WORDS),
    matchedBuildings,
    matchedBuilding: matchedBuildings[0],
    matchedUnit,
  };
}
