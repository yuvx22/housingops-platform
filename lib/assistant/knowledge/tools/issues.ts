import { getBuildingUnits, unitBuildings } from "@/data/units";
import { getHousingIssues } from "@/lib/queries/issues";

import type { KnowledgeAnswer } from "../types";

function getOpenIssues() {
  return getHousingIssues().filter((issue) => issue.status !== "Resolved");
}

export function issueBlockers(): KnowledgeAnswer {
  const blockers = getOpenIssues().filter((issue) => issue.moveInBlocker);
  const sample = blockers.slice(0, 6);

  return {
    intentLabel: "issues.blockers",
    deterministicAnswer:
      blockers.length === 0
        ? "No open issues are currently flagged as a move-in blocker."
        : `${blockers.length} open issue${blockers.length === 1 ? " is" : "s are"} currently flagged as a move-in blocker${sample.length ? `, including ${sample.map((issue) => `${issue.title} (${issue.buildingName} ${issue.unitIdentifier})`).join("; ")}` : ""}.`,
    facts: { metric: "issue_blockers", value: blockers.length, sample: sample.map((issue) => ({ id: issue.id, title: issue.title })), provenance: ["issues"] },
    citations: sample.map((issue) => ({ label: issue.title, href: `/issues/${issue.id}` })),
  };
}

export function openIssueCount(): KnowledgeAnswer {
  const open = getOpenIssues();

  return {
    intentLabel: "issues.open_count",
    deterministicAnswer: `${open.length} issue${open.length === 1 ? " is" : "s are"} currently open across the portfolio.`,
    facts: { metric: "open_issue_count", value: open.length, provenance: ["issues"] },
    citations: [{ label: "Issues workspace", href: "/issues" }],
  };
}

// Which issue category is responsible for the most move-in-blocking issues
// across the whole portfolio right now.
export function topBlockerCategories(): KnowledgeAnswer {
  const blockers = getOpenIssues().filter((issue) => issue.moveInBlocker);
  const byCategory = blockers.reduce<Record<string, number>>((counts, issue) => {
    counts[issue.category] = (counts[issue.category] ?? 0) + 1;
    return counts;
  }, {});
  const ranked = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];

  return {
    intentLabel: "issues.top_blocker_categories",
    deterministicAnswer:
      !top
        ? "No issue category currently has open move-in blockers."
        : `${top[0]} is the category responsible for the most move-in blockers right now (${top[1]} of ${blockers.length} total blocker${blockers.length === 1 ? "" : "s"}).`,
    facts: { metric: "top_blocker_categories", ranked: ranked.map(([category, count]) => ({ category, count })), provenance: ["issues"] },
    citations: [{ label: "Issues workspace", href: "/issues" }],
  };
}

function getLayoutTypeForUnit(buildingId: string, unitId: string): string | undefined {
  const building = unitBuildings.find((candidate) => candidate.id === buildingId);
  if (!building) return undefined;
  return getBuildingUnits(building).find((unit) => unit.id === unitId)?.layoutType;
}

// Which floor plan type currently has the most outstanding (open) issues.
export function topFloorPlanByIssues(): KnowledgeAnswer {
  const open = getOpenIssues();
  const byLayout = new Map<string, number>();

  for (const issue of open) {
    const layoutType = getLayoutTypeForUnit(issue.buildingId, issue.unitId);
    if (!layoutType) continue;
    byLayout.set(layoutType, (byLayout.get(layoutType) ?? 0) + 1);
  }

  const ranked = Array.from(byLayout.entries()).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];

  return {
    intentLabel: "issues.top_floor_plan_by_issues",
    deterministicAnswer:
      !top
        ? "No floor plan currently has outstanding issues."
        : `${top[0]} units currently have the most outstanding issues (${top[1]} open issue${top[1] === 1 ? "" : "s"}).`,
    facts: { metric: "top_floor_plan_by_issues", ranked: ranked.map(([layoutType, count]) => ({ layoutType, count })), provenance: ["issues", "inventory"] },
    citations: [{ label: "Issues workspace", href: "/issues" }],
  };
}
