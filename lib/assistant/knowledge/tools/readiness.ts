import { getHousingIssues } from "@/lib/queries/issues";
import {
  getBuildingReadinessBoard,
  getEnrichedBuildingUnits,
  getEnrichedUnitBuildingById,
  getEnrichedUnitBuildings,
  getEnrichedUnitOperationalDetail,
  getPortfolioReadinessTotals,
  type BuildingReadinessBoardEntry,
} from "@/lib/queries/units";
import { getVendorBuildingImpact } from "@/lib/queries/vendors";

import type { ResolvedBuilding, ResolvedUnit } from "../resolvers";
import type { KnowledgeAnswer } from "../types";

// Readiness domain -- the largest domain, since "is this unit/building ready,
// and if not, why" is the single most common category of operational
// question (Cycle 18's operational-facts + multi-hop categories, 34 of the
// 112 gold scenarios). Every function here is read-only and portfolio-scoped
// only when the question genuinely requires it; single-building/single-unit
// questions are always resolved to exactly one building/unit before any
// database-backed enrichment runs (see ../resolvers.ts), so a specific
// question never pays a portfolio-wide query cost.

// Computed once per request and threaded through composite capabilities
// (e.g. staffingPriorityRecommendation) so a single question never triggers
// the portfolio-wide per-building enrichment scan more than once.
export function getReadinessBoard(): BuildingReadinessBoardEntry[] {
  return getBuildingReadinessBoard();
}

export function readyCount(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const totals = getPortfolioReadinessTotals(board);

  return {
    intentLabel: "readiness.ready_count",
    deterministicAnswer: `${totals.readyUnits} of ${totals.totalUnits} unit${totals.totalUnits === 1 ? "" : "s"} are currently Ready or Provisionally Ready.`,
    facts: { metric: "ready_units", value: totals.readyUnits, totalUnits: totals.totalUnits, provenance: ["readiness"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function blockedCount(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const totals = getPortfolioReadinessTotals(board);

  return {
    intentLabel: "readiness.blocked_count",
    deterministicAnswer: `${totals.blockerCount} unit${totals.blockerCount === 1 ? " is" : "s are"} currently blocked (Needs Work or Reinspection Required), out of ${totals.totalUnits} total.`,
    facts: { metric: "blocked_units", value: totals.blockerCount, totalUnits: totals.totalUnits, provenance: ["readiness"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function notInspectedCount(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const totals = getPortfolioReadinessTotals(board);

  return {
    intentLabel: "readiness.not_inspected_count",
    deterministicAnswer: `${totals.notInspectedUnits} unit${totals.notInspectedUnits === 1 ? "" : "s"} ${totals.notInspectedUnits === 1 ? "has" : "have"} not been inspected yet, out of ${totals.totalUnits} total.`,
    facts: { metric: "not_inspected_units", value: totals.notInspectedUnits, totalUnits: totals.totalUnits, provenance: ["readiness"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function readyPercentage(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const totals = getPortfolioReadinessTotals(board);
  const percent = totals.totalUnits === 0 ? 0 : Math.round((totals.readyUnits / totals.totalUnits) * 100);

  return {
    intentLabel: "readiness.ready_percentage",
    deterministicAnswer: `${percent}% of units across the portfolio (${totals.readyUnits} of ${totals.totalUnits}) are currently Ready or Provisionally Ready.`,
    facts: { metric: "ready_percentage", value: percent, readyUnits: totals.readyUnits, totalUnits: totals.totalUnits, provenance: ["readiness"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function mostBlockedBuilding(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const ranked = [...board].sort((a, b) => b.summary.blockerCount - a.summary.blockerCount);
  const top = ranked[0];

  return {
    intentLabel: "readiness.most_blocked_building",
    deterministicAnswer:
      !top || top.summary.blockerCount === 0
        ? "No building currently has any blocked units."
        : `${top.building.name} has the most blocked units right now (${top.summary.blockerCount} of ${top.summary.totalUnits}).`,
    facts: {
      metric: "most_blocked_building",
      buildingId: top?.building.id,
      buildingName: top?.building.name,
      blockedCount: top?.summary.blockerCount ?? 0,
      totalUnits: top?.summary.totalUnits ?? 0,
      provenance: ["readiness"],
    },
    citations: top ? [{ label: top.building.name, href: `/units/${top.building.id}` }] : [],
  };
}

export function mostBehindRelative(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const ranked = [...board]
    .filter((entry) => entry.summary.totalUnits > 0)
    .sort((a, b) => b.summary.blockerCount / b.summary.totalUnits - a.summary.blockerCount / a.summary.totalUnits);
  const top = ranked[0];
  const ratio = top ? Math.round((top.summary.blockerCount / top.summary.totalUnits) * 100) : 0;

  return {
    intentLabel: "readiness.most_behind_relative",
    deterministicAnswer:
      !top || top.summary.blockerCount === 0
        ? "No building currently has any blocked units, relative to its size or otherwise."
        : `${top.building.name} is furthest behind relative to its size: ${top.summary.blockerCount} of its ${top.summary.totalUnits} units (${ratio}%) are blocked.`,
    facts: {
      metric: "most_behind_relative",
      buildingId: top?.building.id,
      buildingName: top?.building.name,
      blockedPercent: ratio,
      provenance: ["readiness"],
    },
    citations: top ? [{ label: top.building.name, href: `/units/${top.building.id}` }] : [],
  };
}

export function compareBuildingsReadiness(
  buildings: ResolvedBuilding[],
  board: BuildingReadinessBoardEntry[] = getReadinessBoard(),
): KnowledgeAnswer {
  const rows = buildings.map(({ buildingId, buildingName }) => {
    const entry = board.find((candidate) => candidate.building.id === buildingId);
    return {
      buildingId,
      buildingName,
      totalUnits: entry?.summary.totalUnits ?? 0,
      blockedUnits: entry?.summary.blockerCount ?? 0,
      readinessPercent: entry?.readinessPercent ?? 0,
    };
  });

  const worse = [...rows].sort((a, b) => b.blockedUnits - a.blockedUnits || a.readinessPercent - b.readinessPercent)[0];

  return {
    intentLabel: "readiness.compare_buildings",
    deterministicAnswer: `${rows
      .map((row) => `${row.buildingName} (${row.readinessPercent}% ready, ${row.blockedUnits} blocked of ${row.totalUnits})`)
      .join(" vs. ")}. ${worse.buildingName} is currently the worse of the two on readiness.`,
    facts: { metric: "compare_buildings_readiness", rows, worse: worse.buildingName, provenance: ["readiness"] },
    citations: rows.map((row) => ({ label: row.buildingName, href: `/units/${row.buildingId}` })),
  };
}

function buildingNotFound(buildingName: string): KnowledgeAnswer {
  return {
    intentLabel: "readiness.building_not_found",
    deterministicAnswer: `HousingOps does not have a verified record for "${buildingName}".`,
    facts: { metric: "building_not_found", buildingName, provenance: ["readiness"] },
    citations: [],
  };
}

export function explainBuildingBlockers(buildingId: string, buildingName: string): KnowledgeAnswer {
  const building = getEnrichedUnitBuildingById(buildingId);
  if (!building) return buildingNotFound(buildingName);

  const units = getEnrichedBuildingUnits(building);
  const blockedUnits = units.filter((unit) => unit.readinessStatus === "Needs Work" || unit.readinessStatus === "Reinspection Required");
  const blockerIssues = getHousingIssues()
    .filter((issue) => issue.buildingId === buildingId && issue.status !== "Resolved" && issue.moveInBlocker)
    .slice(0, 5);
  const vendorImpact = getVendorBuildingImpact().find((entry) => entry.buildingId === buildingId);

  const parts: string[] = [`${building.name} has ${blockedUnits.length} of ${units.length} units blocked.`];
  if (blockerIssues.length > 0) {
    parts.push(
      `Move-in-blocking issues include: ${blockerIssues.map((issue) => `${issue.title} (${issue.category}, ${issue.unitIdentifier})`).join("; ")}.`,
    );
  }
  if (vendorImpact && vendorImpact.blockerCount > 0) {
    parts.push(`${vendorImpact.blockerCount} of those blockers are tied to outstanding vendor work orders.`);
  }
  if (blockerIssues.length === 0 && (!vendorImpact || vendorImpact.blockerCount === 0) && blockedUnits.length > 0) {
    parts.push("Blocked units are pending reinspection rather than an open move-in-blocking issue.");
  }

  return {
    intentLabel: "readiness.explain_building_blockers",
    deterministicAnswer: parts.join(" "),
    facts: {
      metric: "explain_building_blockers",
      buildingId,
      buildingName: building.name,
      blockedUnitCount: blockedUnits.length,
      totalUnits: units.length,
      blockerIssues: blockerIssues.map((issue) => ({ id: issue.id, title: issue.title, category: issue.category })),
      vendorBlockerCount: vendorImpact?.blockerCount ?? 0,
      provenance: ["readiness", "issues", "vendors"],
    },
    citations: [
      { label: building.name, href: `/units/${buildingId}` },
      ...blockerIssues.map((issue) => ({ label: issue.title, href: `/issues/${issue.id}` })),
    ],
    suggestedActions: [{ label: `Review ${building.name}`, href: `/units/${buildingId}` }],
  };
}

function unitNotFound(identifierHint: string): KnowledgeAnswer {
  return {
    intentLabel: "readiness.unit_not_found",
    deterministicAnswer: `HousingOps does not have a verified record for "${identifierHint}".`,
    facts: { metric: "unit_not_found", identifierHint, provenance: ["readiness"] },
    citations: [],
  };
}

export function explainUnitBlockers(unit: ResolvedUnit): KnowledgeAnswer {
  const building = getEnrichedUnitBuildingById(unit.buildingId);
  if (!building) return unitNotFound(unit.identifier);

  const detail = getEnrichedUnitOperationalDetail(building, unit.unitId);
  if (!detail) return unitNotFound(unit.identifier);

  const incompleteBlocking = detail.readinessChecklist.filter((item) => !item.complete && item.blockingMoveIn);
  const parts: string[] = [`${unit.identifier} (${building.name}) is currently marked "${detail.unit.readinessStatus}".`];

  if (detail.openIssues.length > 0) {
    parts.push(
      `Open issues: ${detail.openIssues
        .slice(0, 5)
        .map((issue) => `${issue.category} (${issue.priority}) in ${issue.location}`)
        .join("; ")}.`,
    );
  }
  if (incompleteBlocking.length > 0) {
    parts.push(`Outstanding move-in requirements: ${incompleteBlocking.map((item) => item.label).join("; ")}.`);
  }
  if (detail.openIssues.length === 0 && incompleteBlocking.length === 0) {
    parts.push("No open issues or outstanding move-in requirements are recorded for this unit.");
  }

  return {
    intentLabel: "readiness.explain_unit_blockers",
    deterministicAnswer: parts.join(" "),
    facts: {
      metric: "explain_unit_blockers",
      buildingId: unit.buildingId,
      unitId: unit.unitId,
      unitIdentifier: unit.identifier,
      readinessStatus: detail.unit.readinessStatus,
      moveInBlockerCount: detail.moveInBlockerCount,
      openIssueCount: detail.openIssues.length,
      provenance: ["readiness", "issues"],
    },
    citations: [{ label: `${building.name} ${unit.identifier}`, href: `/units/${unit.buildingId}/${unit.unitId}` }],
  };
}

export function unitReadinessLookup(unit: ResolvedUnit): KnowledgeAnswer {
  const building = getEnrichedUnitBuildingById(unit.buildingId);
  if (!building) return unitNotFound(unit.identifier);

  const units = getEnrichedBuildingUnits(building);
  const match = units.find((candidate) => candidate.id === unit.unitId);
  if (!match) return unitNotFound(unit.identifier);

  return {
    intentLabel: "readiness.unit_readiness_lookup",
    deterministicAnswer: `${unit.identifier} (${building.name}) is currently ${match.readinessStatus}${match.readinessStatus === "Ready" ? " and move-in ready" : ""}.`,
    facts: {
      metric: "unit_readiness_status",
      buildingId: unit.buildingId,
      unitId: unit.unitId,
      unitIdentifier: unit.identifier,
      readinessStatus: match.readinessStatus,
      provenance: ["readiness"],
    },
    citations: [{ label: `${building.name} ${unit.identifier}`, href: `/units/${unit.buildingId}/${unit.unitId}` }],
  };
}

type ReinspectionUnit = { buildingId: string; buildingName: string; unitId: string; identifier: string };

export function getReinspectionUnits(): ReinspectionUnit[] {
  const buildings = getEnrichedUnitBuildings();
  const result: ReinspectionUnit[] = [];

  for (const building of buildings) {
    for (const unit of getEnrichedBuildingUnits(building)) {
      if (unit.readinessStatus === "Reinspection Required") {
        result.push({ buildingId: building.id, buildingName: building.name, unitId: unit.id, identifier: unit.identifier });
      }
    }
  }

  return result;
}

export function reinspectionNeeded(): KnowledgeAnswer {
  const units = getReinspectionUnits();
  const sample = units.slice(0, 8);

  return {
    intentLabel: "readiness.reinspection_needed",
    deterministicAnswer:
      units.length === 0
        ? "No units currently need reinspection."
        : `${units.length} unit${units.length === 1 ? "" : "s"} currently need reinspection${sample.length ? `, including ${sample.map((unit) => `${unit.buildingName} ${unit.identifier}`).join(", ")}` : ""}.`,
    facts: { metric: "reinspection_needed", value: units.length, sample, provenance: ["readiness"] },
    citations: sample.map((unit) => ({ label: `${unit.buildingName} ${unit.identifier}`, href: `/units/${unit.buildingId}/${unit.unitId}` })),
  };
}

// Real-data analog of the Cycle 18 synthetic fixture's "awaiting
// reinspection after vendor completion" concept: units needing reinspection
// that also have at least one already-resolved issue in a vendor-handled
// category (i.e. the vendor's side of the work is done; only the
// reinspection remains).
const VENDOR_HANDLED_CATEGORIES = new Set(["Plumbing", "Pest", "Cleaning", "Paint", "Furniture", "Appliance", "Mold/Moisture"]);

export function unitsAwaitingReinspectionAfterVendorWork(): KnowledgeAnswer {
  const reinspectionUnits = getReinspectionUnits();
  const resolvedVendorIssuesByUnit = new Map<string, number>();
  for (const issue of getHousingIssues()) {
    if (issue.status !== "Resolved" || !VENDOR_HANDLED_CATEGORIES.has(issue.category)) continue;
    resolvedVendorIssuesByUnit.set(issue.unitId, (resolvedVendorIssuesByUnit.get(issue.unitId) ?? 0) + 1);
  }

  const matches = reinspectionUnits.filter((unit) => (resolvedVendorIssuesByUnit.get(unit.unitId) ?? 0) > 0);

  return {
    intentLabel: "readiness.awaiting_reinspection_after_vendor",
    deterministicAnswer:
      matches.length === 0
        ? "No units are currently awaiting reinspection after vendor work completed."
        : `${matches.length} unit${matches.length === 1 ? " is" : "s are"} awaiting reinspection after vendor work completed: ${matches
            .slice(0, 8)
            .map((unit) => `${unit.buildingName} ${unit.identifier}`)
            .join(", ")}.`,
    facts: { metric: "awaiting_reinspection_after_vendor", value: matches.length, sample: matches.slice(0, 8), provenance: ["readiness", "vendors", "issues"] },
    citations: matches.slice(0, 8).map((unit) => ({ label: `${unit.buildingName} ${unit.identifier}`, href: `/units/${unit.buildingId}/${unit.unitId}` })),
  };
}

// If every open Safety-category issue were resolved today, how many
// currently-blocked units would become Ready -- a deterministic
// counterfactual computed from real per-unit issue categories, never a
// model-invented estimate.
export function safetyResolutionImpact(): KnowledgeAnswer {
  const buildings = getEnrichedUnitBuildings();
  const openIssuesByUnit = new Map<string, Set<string>>();
  for (const issue of getHousingIssues()) {
    if (issue.status === "Resolved") continue;
    const categories = openIssuesByUnit.get(issue.unitId) ?? new Set<string>();
    categories.add(issue.category);
    openIssuesByUnit.set(issue.unitId, categories);
  }

  let wouldBecomeReady = 0;
  for (const building of buildings) {
    for (const unit of getEnrichedBuildingUnits(building)) {
      if (unit.readinessStatus !== "Needs Work" && unit.readinessStatus !== "Reinspection Required") continue;
      const categories = openIssuesByUnit.get(unit.id);
      if (categories && categories.size > 0 && [...categories].every((category) => category === "Safety")) {
        wouldBecomeReady += 1;
      }
    }
  }

  return {
    intentLabel: "readiness.safety_resolution_impact",
    deterministicAnswer:
      wouldBecomeReady === 0
        ? "Resolving every open Safety issue today would not, by itself, bring any additional unit to Ready — every currently blocked unit has at least one other open issue category."
        : `${wouldBecomeReady} unit${wouldBecomeReady === 1 ? "" : "s"} would become Ready if every open Safety issue were resolved today.`,
    facts: { metric: "safety_resolution_impact", value: wouldBecomeReady, provenance: ["readiness", "issues"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

// Preserves the exact deterministic answer text/logic of the pre-Sprint
// 19/20 "walkthrough-ready" intent byte-for-byte.
export function walkthroughReadySummary(): KnowledgeAnswer {
  const buildings = getEnrichedUnitBuildings();
  const readyUnits = buildings.flatMap((building) =>
    getEnrichedBuildingUnits(building)
      .filter((unit) => unit.readinessStatus === "Ready")
      .map((unit) => ({ buildingId: building.id, buildingName: building.name, unitId: unit.id, identifier: unit.identifier })),
  );
  const sample = readyUnits.slice(0, 8);

  const deterministicAnswer =
    readyUnits.length === 0
      ? "No units are currently marked fully Ready for final walkthrough — check back after outstanding issues are resolved."
      : `${readyUnits.length} unit${readyUnits.length === 1 ? " is" : "s are"} marked Ready for final walkthrough right now${sample.length ? `, including ${sample.map((unit) => `${unit.buildingName} ${unit.identifier}`).join(", ")}` : ""}.`;

  return {
    intentLabel: "readiness.walkthrough_ready",
    deterministicAnswer,
    facts: { readyUnitCount: readyUnits.length, sample, provenance: ["readiness"] },
    citations: sample.map((unit) => ({ label: `${unit.buildingName} ${unit.identifier}`, href: `/units/${unit.buildingId}/${unit.unitId}` })),
  };
}

export function staffingPriorityRecommendation(board: BuildingReadinessBoardEntry[] = getReadinessBoard()): KnowledgeAnswer {
  const ranked = [...board].sort((a, b) => b.riskScore - a.riskScore);
  const top = ranked[0];
  if (!top || top.riskScore === 0) {
    return {
      intentLabel: "readiness.staffing_priority",
      deterministicAnswer: "No building currently stands out as a staffing priority — risk is low across the portfolio.",
      facts: { metric: "staffing_priority", provenance: ["readiness"] },
      citations: [],
    };
  }

  const explanation = explainBuildingBlockers(top.building.id, top.building.name);

  return {
    intentLabel: "readiness.staffing_priority",
    deterministicAnswer: `Prioritize ${top.building.name} today (risk score ${top.riskScore}). ${explanation.deterministicAnswer}`,
    facts: {
      metric: "staffing_priority",
      buildingId: top.building.id,
      buildingName: top.building.name,
      riskScore: top.riskScore,
      ...(typeof explanation.facts === "object" && explanation.facts ? explanation.facts : {}),
      provenance: ["readiness", "issues", "vendors"],
    },
    citations: explanation.citations,
    suggestedActions: [{ label: `Review ${top.building.name}`, href: `/units/${top.building.id}` }],
  };
}
