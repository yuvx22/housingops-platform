import * as checkout from "./tools/checkout";
import * as dailyOps from "./tools/dailyOps";
import * as history from "./tools/history";
import * as inspections from "./tools/inspections";
import * as inventory from "./tools/inventory";
import * as issues from "./tools/issues";
import * as readiness from "./tools/readiness";
import * as tasks from "./tools/tasks";
import * as vendors from "./tools/vendors";
import type { QuestionSignals } from "./signals";
import type { KnowledgeAnswer, KnowledgeDomain } from "./types";

// The capability registry: a flat, data-driven list replacing the old
// implementation's four-branch if-chain. Each capability declares exactly
// which domains it touches (enforced by ../permissions.ts before it ever
// runs) and a `matches` predicate over the structured signals from
// ./signals.ts -- never a bare `question.includes(...)`.
//
// Rule ordering / specificity: when more than one capability matches a
// question, the planner picks the highest `weight`, breaking ties by
// declaration order. Weights are hand-assigned (not auto-counted) so the
// intent is legible in one place:
//   1 = a single broad signal (kept for the three pre-existing bundle
//       intents' exact historical phrasing space)
//   2 = a single specific signal, or the pre-existing intents' original
//       "two loose keywords" shape, preserved for backward compatibility
//   3 = a genuinely specific combination (2-3 signals, or one resolved
//       entity + a qualifier)
//   4 = a highly specific combination that must win over a more generic
//       same-domain rule (e.g. "blocked BECAUSE OF vendor delays" must beat
//       the plain vendor-blocking bundle)
// See the inline comment on each rule for exactly which historical
// behavior or Cycle 18 finding its ordering is protecting.
export type Capability = {
  id: string;
  domains: KnowledgeDomain[];
  weight: number;
  matches: (s: QuestionSignals) => boolean;
  handler: (s: QuestionSignals) => KnowledgeAnswer;
};

export const CAPABILITIES: Capability[] = [
  // --- Single-unit lookups (most specific: a real unit was resolved) -----
  {
    id: "explain-unit-blockers",
    domains: ["readiness", "issues"],
    weight: 3,
    matches: (s) => Boolean(s.matchedUnit) && (s.wantsExplanation || s.mentionsBlocked),
    handler: (s) => readiness.explainUnitBlockers(s.matchedUnit!),
  },
  {
    id: "unit-readiness-lookup",
    domains: ["readiness"],
    weight: 2,
    // Excludes wantsExplanation so "what is preventing Unit X from ready"
    // routes to the richer explain-unit-blockers rule above instead.
    matches: (s) => Boolean(s.matchedUnit) && s.mentionsReady && !s.wantsExplanation,
    handler: (s) => readiness.unitReadinessLookup(s.matchedUnit!),
  },

  // --- Building comparison (two+ real buildings named) -------------------
  {
    id: "compare-buildings",
    domains: ["inventory", "readiness"],
    weight: 3,
    matches: (s) => s.wantsComparison && s.matchedBuildings.length >= 2,
    handler: (s) =>
      s.mentionsReady || s.mentionsBlocked
        ? readiness.compareBuildingsReadiness(s.matchedBuildings)
        : inventory.compareUnitCounts(s.matchedBuildings),
  },

  // --- Single-building explanation / lookup -------------------------------
  {
    id: "explain-building-blockers",
    domains: ["readiness", "issues", "vendors"],
    weight: 3,
    matches: (s) => Boolean(s.matchedBuilding) && s.wantsExplanation && !s.matchedUnit,
    handler: (s) => readiness.explainBuildingBlockers(s.matchedBuilding!.buildingId, s.matchedBuilding!.buildingName),
  },
  {
    id: "units-in-building",
    domains: ["inventory"],
    weight: 3,
    matches: (s) => Boolean(s.matchedBuilding) && s.wantsCount && s.mentionsUnit,
    handler: (s) => inventory.unitsInBuilding(s.matchedBuilding!.buildingId, s.matchedBuilding!.buildingName),
  },

  // --- Staffing / prioritization recommendation ---------------------------
  {
    id: "staffing-priority",
    domains: ["readiness", "issues", "vendors"],
    weight: 3,
    matches: (s) => s.mentionsStaffing && (s.wantsExplanation || s.wantsRanking),
    handler: () => readiness.staffingPriorityRecommendation(),
  },

  // --- Counterfactual (must outrank generic Safety/issue rules) ----------
  {
    id: "safety-resolution-impact",
    domains: ["readiness", "issues"],
    weight: 4,
    matches: (s) => s.mentionsSafety && s.wantsHypothetical,
    handler: () => readiness.safetyResolutionImpact(),
  },

  // --- Vendor + reinspection join (must outrank plain reinspection) ------
  {
    id: "units-awaiting-reinspection-after-vendor",
    domains: ["readiness", "vendors", "issues"],
    weight: 3,
    matches: (s) => s.mentionsReinspection && s.mentionsVendor,
    handler: () => readiness.unitsAwaitingReinspectionAfterVendorWork(),
  },
  {
    id: "vendor-reinspection-backlog",
    domains: ["vendors", "readiness"],
    weight: 4,
    matches: (s) => s.mentionsVendor && s.mentionsReinspection && s.wantsRanking,
    handler: () => vendors.vendorReinspectionBacklog(new Set(readiness.getReinspectionUnits().map((u) => u.unitId))),
  },
  {
    id: "reinspection-needed",
    domains: ["readiness"],
    weight: 2,
    matches: (s) => s.mentionsReinspection && !s.mentionsVendor,
    handler: () => readiness.reinspectionNeeded(),
  },

  // --- Building-level ranking ----------------------------------------------
  {
    id: "most-behind-relative",
    domains: ["readiness"],
    weight: 4,
    matches: (s) => s.wantsRanking && s.mentionsBuilding && s.mentionsRelative,
    handler: () => readiness.mostBehindRelative(),
  },
  {
    id: "most-blocked-building",
    domains: ["readiness"],
    weight: 3,
    matches: (s) => s.wantsRanking && s.mentionsBuilding && s.mentionsBlocked,
    handler: () => readiness.mostBlockedBuilding(),
  },

  // --- Portfolio-wide issue aggregation ------------------------------------
  {
    id: "top-floor-plan-by-issues",
    domains: ["issues", "inventory"],
    weight: 3,
    matches: (s) => s.mentionsFloor && s.wantsRanking,
    handler: () => issues.topFloorPlanByIssues(),
  },
  {
    id: "top-blocker-categories",
    domains: ["issues"],
    weight: 3,
    matches: (s) => s.wantsRanking && s.mentionsBlocked && !s.mentionsBuilding && !s.mentionsIssue && !s.mentionsVendor,
    handler: () => issues.topBlockerCategories(),
  },
  {
    id: "issue-blockers",
    domains: ["issues"],
    weight: 3,
    matches: (s) => s.mentionsIssue && s.mentionsBlocked && !s.mentionsTask,
    handler: () => issues.issueBlockers(),
  },
  {
    id: "open-issue-count",
    domains: ["issues"],
    weight: 3,
    matches: (s) => s.wantsCount && s.mentionsIssue && !s.mentionsBlocked && !s.mentionsTask,
    handler: () => issues.openIssueCount(),
  },

  // --- Vendor domain (specific joins outrank the plain roster/blocking) --
  {
    id: "vendor-caused-blocked-units",
    domains: ["vendors", "readiness"],
    weight: 4,
    matches: (s) => s.wantsCount && s.mentionsBlocked && s.mentionsVendor,
    handler: () => vendors.vendorCausedBlockedUnits(),
  },
  {
    id: "vendor-roster-summary",
    domains: ["vendors"],
    weight: 3,
    // Fixes the Cycle 18 baseline finding (AI-OPS-016): a plain vendor-roster
    // count question must not fall into the move-in-blocker-focused bundle
    // below just because it contains the word "vendor".
    matches: (s) => s.mentionsVendor && s.wantsCount && !s.mentionsBlocked,
    handler: () => vendors.vendorRosterSummary(),
  },
  {
    id: "vendor-blocking",
    domains: ["vendors", "readiness"],
    weight: 2,
    matches: (s) => s.mentionsVendor && s.mentionsBlocked,
    handler: () => vendors.vendorBlockingSummary(),
  },

  // --- Task domain ---------------------------------------------------------
  {
    id: "tasks-due-today-count",
    domains: ["tasks"],
    weight: 3,
    matches: (s) => s.mentionsTask && s.mentionsToday && !s.mentionsOverdue,
    handler: () => dailyOps.tasksDueTodayCount(),
  },
  {
    id: "overdue-tasks",
    domains: ["tasks"],
    weight: 3,
    matches: (s) => s.mentionsTask && s.mentionsOverdue,
    handler: () => tasks.overdueTasks(),
  },

  // --- Checkout / inspections ------------------------------------------------
  {
    id: "checkout-pending-count",
    domains: ["checkout"],
    weight: 2,
    matches: (s) => s.mentionsCheckout && s.wantsCount,
    handler: () => checkout.checkoutPendingCount(),
  },
  {
    id: "inspections-remaining-count",
    domains: ["inspections"],
    weight: 2,
    matches: (s) => s.mentionsInspection && s.wantsCount && !s.mentionsReinspection,
    handler: () => inspections.inspectionsRemainingCount(),
  },

  // --- Readiness portfolio metrics -----------------------------------------
  {
    id: "ready-percentage",
    domains: ["readiness"],
    weight: 3,
    matches: (s) => s.mentionsReady && s.mentionsRelative,
    handler: () => readiness.readyPercentage(),
  },
  {
    id: "not-inspected-count",
    domains: ["readiness"],
    weight: 3,
    matches: (s) => s.wantsCount && s.mentionsNotInspected,
    handler: () => readiness.notInspectedCount(),
  },
  {
    id: "blocked-count",
    domains: ["readiness"],
    weight: 2,
    matches: (s) => s.wantsCount && s.mentionsBlocked && !s.mentionsBuilding && !s.mentionsVendor,
    handler: () => readiness.blockedCount(),
  },
  {
    id: "ready-count",
    domains: ["readiness"],
    weight: 2,
    matches: (s) => s.wantsCount && s.mentionsReady && !s.mentionsBlocked,
    handler: () => readiness.readyCount(),
  },

  // --- The three pre-existing bundle intents (byte-for-byte preserved) ---
  {
    id: "walkthrough-ready",
    domains: ["readiness"],
    weight: 2,
    // Preserves the original "ready" + "unit" substring behavior for
    // non-count phrasings (e.g. the exact SUPPORTED_QUESTIONS example);
    // excludes wantsCount so "how many units are ready" prefers the more
    // precise ready-count rule above instead.
    matches: (s) => s.mentionsReady && s.mentionsUnit && !s.wantsCount,
    handler: () => readiness.walkthroughReadySummary(),
  },
  {
    id: "risk",
    domains: ["readiness", "issues"],
    weight: 2,
    matches: (s) => s.mentionsRisk,
    handler: () => dailyOps.riskSummary(),
  },
  {
    id: "today",
    domains: ["tasks", "issues", "inspections"],
    weight: 1,
    matches: (s) => s.mentionsToday,
    handler: () => dailyOps.todaySummary(),
  },

  // --- History / audit (Supervisor+Admin only -- see ../permissions.ts) --
  {
    id: "recent-history",
    domains: ["history"],
    weight: 2,
    matches: (s) => s.mentionsHistory,
    handler: () => history.recentAuditActivity(),
  },

  // --- Inventory (broad, kept lowest weight among count questions) -------
  {
    id: "building-count",
    domains: ["inventory"],
    weight: 2,
    matches: (s) => s.wantsCount && s.mentionsBuilding && !s.mentionsUnit && !s.mentionsRisk && !s.mentionsFloor && !s.matchedBuilding,
    handler: () => inventory.buildingCount(),
  },
  {
    id: "total-floor-count",
    domains: ["inventory"],
    weight: 2,
    matches: (s) => s.wantsCount && s.mentionsFloor && !s.wantsRanking,
    handler: () => inventory.totalFloorCount(),
  },
  {
    id: "total-units",
    domains: ["inventory"],
    weight: 2,
    matches: (s) => s.wantsCount && s.mentionsUnit && !s.mentionsBuilding && !s.mentionsReady && !s.mentionsBlocked && !s.matchedUnit,
    handler: () => inventory.totalUnits(),
  },
];
