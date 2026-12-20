import type { InspectionIssueCategory, InspectionItemStatus, InspectionPriority } from "@/data/inspections";

import {
  CONTINUOUS_MALFUNCTION_PATTERN,
  DAMAGE_PATTERN,
  NEEDS_LOOK_PATTERN,
  NOT_FUNCTIONING_PATTERN,
  POSITIVE_CONDITION_PATTERN,
  STUCK_PATTERN,
  testConditionPattern,
} from "./conditionSignals";

// Deterministic status/category/priority/blocker detection for a single
// space-scoped clause of dictation. Extracted from lib/ai/localProvider.ts
// (Cycle 18/Sprint 19-20) and expanded during Sprint 21 to fix the specific
// under-detection bugs the inspection-extraction eval category surfaced —
// see docs/ai/EVALUATION_FOUNDATION.md and evals/ai/scenarios/inspectionExtraction.ts.
//
// Post-Sprint-21-holdout fix: keyword matching now requires a word boundary
// on both ends instead of plain substring `.includes()`. Plain substring
// matching let short keywords fire inside unrelated words -- "ant" (a Pest
// keyword) matched inside "constantly", and "hole" (a Maintenance/Failed
// keyword) matched inside "whole" ("the whole unit looks good" would have
// been wrongly flagged as unsafe/damaged). See the unseen-holdout report
// (H-03) for the reproduction.
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const keywordPatternCache = new Map<string, RegExp>();
function hasKeyword(lower: string, keyword: string): boolean {
  let pattern = keywordPatternCache.get(keyword);
  if (!pattern) {
    pattern = new RegExp(`\\b${escapeRegExp(keyword)}\\b`);
    keywordPatternCache.set(keyword, pattern);
  }
  return pattern.test(lower);
}

// General contraction/negation normalization (generalization-hardening
// pass, item 3). Real dictation/browser speech-to-text produces negation in
// many equivalent surface forms -- "isn't working", "is not working", and
// (with the apostrophe dropped, as browser transcription often does) "isnt
// working" all mean the same thing. Rather than teach every condition
// pattern in conditionSignals.ts to recognize every contraction variant,
// this normalizes ALL of them to one canonical explicit "AUX not" form
// up front (handling the apostrophe-dropped case via the optional `'?` in
// each pattern), so downstream patterns only ever need to look for
// "not <verb>" once. This replaces the earlier, narrower fix that only
// restored dropped apostrophes without unifying the contracted and
// explicit forms.
const NEGATION_CONTRACTION_FIXES: Array<[RegExp, string]> = [
  [/\bisn'?t\b/gi, "is not"],
  [/\baren'?t\b/gi, "are not"],
  [/\bwasn'?t\b/gi, "was not"],
  [/\bweren'?t\b/gi, "were not"],
  [/\bdoesn'?t\b/gi, "does not"],
  [/\bdon'?t\b/gi, "do not"],
  [/\bdidn'?t\b/gi, "did not"],
  [/\bwon'?t\b/gi, "will not"],
  [/\bcan'?t\b/gi, "can not"],
  [/\bwouldn'?t\b/gi, "would not"],
  [/\bcouldn'?t\b/gi, "could not"],
  [/\bshouldn'?t\b/gi, "should not"],
];

function normalizeNegations(text: string): string {
  return NEGATION_CONTRACTION_FIXES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

// Domain-specific fixture/problem-type vocabulary. Deliberately kept as
// literal keyword lists (not generalized patterns) -- these name a closed
// set of real housing nouns/problem types, not an open-ended condition
// descriptor, so there is nothing to "generalize" the way damage/stuck/
// positive-condition language was (see conditionSignals.ts).
export const CATEGORY_KEYWORDS: Array<{ category: InspectionIssueCategory; keywords: string[] }> = [
  {
    category: "Plumbing",
    keywords: ["leak", "leaking", "leaks", "drip", "dripping", "clog", "clogged", "plumbing", "faucet", "pipe", "running toilet", "drain"],
  },
  {
    category: "Mold/Moisture",
    keywords: ["mold", "mildew", "moisture", "damp", "musty", "water stain"],
  },
  {
    category: "Pest",
    keywords: ["roach", "roaches", "cockroach", "bug", "bugs", "pest", "ant", "ants", "mice", "mouse", "rodent", "infestation"],
  },
  {
    category: "Safety",
    keywords: ["smoke detector", "fire alarm", "exposed wire", "spark", "sparked", "hazard", "unsafe", "carbon monoxide"],
  },
  {
    category: "Appliance",
    keywords: ["fridge", "refrigerator", "microwave", "stove", "oven", "dishwasher", "appliance", "malfunction", "malfunctioning"],
  },
  {
    category: "Paint",
    keywords: ["paint", "scuff", "scuffed", "scratch", "scratched", "paint chip"],
  },
  {
    category: "Cleaning",
    keywords: ["trash", "garbage", "dirty", "stain", "stained", "residue", "grime", "mess", "messy", "unclean", "deep clean"],
  },
  {
    category: "Furniture",
    keywords: ["furniture", "chair", "desk", "bed frame", "dresser", "nightstand"],
  },
];

// Maintenance-specific mechanical-fault nouns that don't fit the generic
// damage/stuck/not-functioning patterns above (a latch, a loud noise, and
// vibration/rattling are specific observations, not damage or a jam).
const MAINTENANCE_SPECIFIC_KEYWORDS = ["latch", "loud", "rattling", "rattle", "vibrating"];

// "will not light" (not "won't light") because normalizeNegations expands
// "won't" to "will not" before these keywords are checked.
const DOMAIN_FAILED_KEYWORDS = ["leak", "leaking", "mold", "mildew", "infestation", "hazard", "unsafe", "clogged", "malfunction", "will not light", "sparked"];
const NEEDS_ATTENTION_KEYWORDS = ["should", "could use", "a bit", "slight", "slightly", "worn", "loud", "minor"];
const URGENT_KEYWORDS = ["urgent", "immediately", "asap", "emergency", "dangerous"];
const LOW_KEYWORDS = ["minor", "cosmetic", "small", "slight"];
export const BLOCKER_CATEGORIES: InspectionIssueCategory[] = ["Plumbing", "Safety", "Mold/Moisture", "Pest"];
const BLOCKER_PHRASES = ["cannot move in", "not move-in ready", "move-in blocker", "blocks move-in"];

export function detectCategory(clause: string): InspectionIssueCategory | "" {
  const lower = clause.toLowerCase();
  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((keyword) => hasKeyword(lower, keyword))) return category;
    // In a housing inspection, a fixture "running continuously/non-stop/
    // won't stop" (conditionSignals.ts's generalized malfunction pattern)
    // is overwhelmingly a plumbing fixture (toilet/faucet) -- this is a
    // legitimate domain association, not a re-hard-coding of one holdout
    // phrase, so it's checked alongside Plumbing's own keyword list rather
    // than folded into the generic Maintenance fallback below.
    if (category === "Plumbing" && CONTINUOUS_MALFUNCTION_PATTERN.test(lower)) return category;
  }
  // Generalized condition patterns (conditionSignals.ts) fall through to
  // Maintenance -- a damaged, stuck, or non-functioning fixture that isn't
  // otherwise a plumbing/appliance/safety/pest/mold-specific problem is a
  // general maintenance issue. DAMAGE_PATTERN/STUCK_PATTERN use the
  // negation-aware tester so "isn't damaged"/"nothing is stuck" don't
  // wrongly categorize a positive statement as a maintenance problem.
  if (
    testConditionPattern(DAMAGE_PATTERN, lower) ||
    testConditionPattern(STUCK_PATTERN, lower) ||
    NOT_FUNCTIONING_PATTERN.test(lower) ||
    MAINTENANCE_SPECIFIC_KEYWORDS.some((keyword) => hasKeyword(lower, keyword))
  ) {
    return "Maintenance";
  }
  return "";
}

// "Needs" alone is deliberately excluded from NEEDS_ATTENTION_KEYWORDS
// (Sprint 19/20 had it, which caused "needs pest control immediately" to
// register as Needs Attention even though "immediately"/pest/infestation
// context makes it a clear Failed+Urgent finding) -- explicit Failed and
// urgency signals are checked first, so a bare "needs" only matters once
// those have already come back empty.
function detectStatus(clause: string, category: InspectionIssueCategory | ""): InspectionItemStatus {
  const lower = clause.toLowerCase();
  if (
    DOMAIN_FAILED_KEYWORDS.some((keyword) => hasKeyword(lower, keyword)) ||
    testConditionPattern(DAMAGE_PATTERN, lower) ||
    testConditionPattern(STUCK_PATTERN, lower) ||
    CONTINUOUS_MALFUNCTION_PATTERN.test(lower) ||
    NOT_FUNCTIONING_PATTERN.test(lower)
  ) {
    return "Failed";
  }
  if (POSITIVE_CONDITION_PATTERN.test(lower)) return "Pass";
  // A category-bearing clause with urgency language but no explicit
  // failed/pass keyword (e.g. "roaches ... urgent ... immediately") is a
  // real problem, not merely something to keep an eye on.
  if (category !== "" && URGENT_KEYWORDS.some((keyword) => hasKeyword(lower, keyword))) return "Failed";
  if (NEEDS_ATTENTION_KEYWORDS.some((keyword) => hasKeyword(lower, keyword)) || NEEDS_LOOK_PATTERN.test(lower)) {
    return "Needs Attention";
  }
  if (hasKeyword(lower, "needs") || hasKeyword(lower, "need")) return "Needs Attention";
  // A clause that names a concrete category (a real fixture/issue keyword
  // matched) but has no positive/negative language at all is more likely an
  // unclassified problem worth a look than a pass -- keep the historical
  // default here.
  return "Needs Attention";
}

function detectPriority(
  clause: string,
  status: InspectionItemStatus,
  category: InspectionIssueCategory | "",
): InspectionPriority {
  const lower = clause.toLowerCase();
  if (URGENT_KEYWORDS.some((keyword) => hasKeyword(lower, keyword))) return "Urgent";
  if (status === "Failed" && category !== "" && BLOCKER_CATEGORIES.includes(category)) return "High";
  if (status === "Failed") return "High";
  if (LOW_KEYWORDS.some((keyword) => hasKeyword(lower, keyword))) return "Low";
  return "Medium";
}

function detectBlocker(clause: string, status: InspectionItemStatus, category: InspectionIssueCategory | ""): boolean {
  const lower = clause.toLowerCase();
  if (BLOCKER_PHRASES.some((phrase) => hasKeyword(lower, phrase))) return true;
  return status === "Failed" && category !== "" && BLOCKER_CATEGORIES.includes(category);
}

export type ClauseExtraction = {
  status: InspectionItemStatus;
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
};

export function extractClause(clause: string): ClauseExtraction {
  const normalized = normalizeNegations(clause);
  const category = detectCategory(normalized);
  const status = detectStatus(normalized, category);
  const priority = detectPriority(normalized, status, category);
  const moveInBlocker = detectBlocker(normalized, status, category);
  return { status, category, priority, moveInBlocker };
}
