import { and, desc, eq, ne } from "drizzle-orm";

import {
  getBuildingFloorSummaries,
  getBuildingReadinessSummary,
  getBuildingRiskScore,
  getBuildingUnits as getStructuralBuildingUnits,
  readinessStatuses,
  unitBuildings as structuralUnitBuildings,
  type AssignedTeam,
  type BuildingReadinessSummary,
  type FloorSummary,
  type IssuePriority as UnitIssuePriority,
  type IssueStatus as UnitIssueStatus,
  type ReadinessChecklistItem,
  type ReinspectionTimelineStep,
  type SpaceInspectionState,
  type UnitActivity,
  type UnitAssignedWork,
  type UnitBuilding,
  type UnitDetail,
  type UnitInspectionHistoryItem,
  type UnitOpenIssue,
  type UnitOperationalDetail,
  type UnitReadinessStatus,
  type UnitSpaceDetail,
  type UnitWorkCategory,
} from "@/data/units";
import { db } from "@/db";
import {
  inspectionItems,
  inspections,
  issues,
  spaces,
  tasks,
} from "@/db/schema";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";

// This module overlays REAL operational state (Inspection/Issue/Task rows)
// onto the structural inventory already computed in data/units.ts (floor
// plan mix, room labels, hierarchy — deterministic facts that don't depend
// on runtime data and stay client-safe for the New-form dropdowns). Building
// and unit *display names* are the one structural field that's actually
// admin-editable post-seed, so they're overlaid from the live database rows
// (lib/queries/inventory-names.ts) rather than read from the static
// template — this is what keeps an admin rename visible on every
// operational page, not just /administration. Only pages import this
// module; data/units.ts itself is untouched so every client component that
// reads structural fields from it keeps working.

const categoryMap: Record<string, UnitWorkCategory> = {
  Maintenance: "Maintenance",
  Cleaning: "Cleaning",
  Paint: "Paint",
  Pest: "Pest",
  Plumbing: "Plumbing",
  "Mold/Moisture": "Mold",
  Furniture: "Furniture",
  Appliance: "Appliance",
  Safety: "Safety",
  Other: "Maintenance",
};

const teamMap: Record<string, AssignedTeam> = {
  "RA Inspection Team": "RA Inspection Team",
  Maintenance: "Maintenance",
  Housekeeping: "Housekeeping",
  "Paint Crew": "Paint Crew",
  "Vendor Escort": "Vendor Escort",
  "Operations Lead": "Pending Assignment",
  "Pending Assignment": "Pending Assignment",
};

const issueStatusMap: Record<string, UnitIssueStatus> = {
  Open: "Open",
  Assigned: "Assigned",
  "In Progress": "In Progress",
  "Waiting for Vendor": "In Progress",
  "Reinspection Required": "Ready for Reinspection",
};

function priorityRank(priority: string) {
  return { Urgent: 4, High: 3, Medium: 2, Low: 1 }[priority] ?? 0;
}

type OpenIssueRow = typeof issues.$inferSelect;

function sortByPriorityDesc(rows: OpenIssueRow[]) {
  return [...rows].sort(
    (first, second) => priorityRank(second.priority) - priorityRank(first.priority),
  );
}

export function getEnrichedUnitBuildings(): UnitBuilding[] {
  const buildingNames = getBuildingDisplayNames();
  const openIssues = db.select().from(issues).where(ne(issues.status, "Resolved")).all();
  const inspectedUnitIds = new Set(
    db.select({ unitRoomId: inspections.unitRoomId }).from(inspections).all().map((row) => row.unitRoomId),
  );

  const openIssuesByUnit = new Map<string, OpenIssueRow[]>();
  for (const issue of openIssues) {
    const list = openIssuesByUnit.get(issue.unitRoomId) ?? [];
    list.push(issue);
    openIssuesByUnit.set(issue.unitRoomId, list);
  }

  return structuralUnitBuildings.map((building) => {
    const units = getStructuralBuildingUnits(building);
    let readyUnits = 0;
    let needsWorkUnits = 0;
    let notInspectedUnits = 0;

    for (const unit of units) {
      if (!inspectedUnitIds.has(unit.id)) {
        notInspectedUnits += 1;
        continue;
      }

      if ((openIssuesByUnit.get(unit.id) ?? []).length > 0) {
        needsWorkUnits += 1;
      } else {
        readyUnits += 1;
      }
    }

    return {
      ...building,
      name: buildingNames.get(building.id) ?? building.name,
      readyUnits,
      needsWorkUnits,
      notInspectedUnits,
    };
  });
}

export function getEnrichedUnitBuildingById(buildingId: string) {
  return getEnrichedUnitBuildings().find((building) => building.id === buildingId);
}

export function getEnrichedBuildingUnits(building: UnitBuilding): UnitDetail[] {
  const structuralUnits = getStructuralBuildingUnits(building);
  const unitNames = getUnitDisplayNames();

  const buildingInspections = db
    .select()
    .from(inspections)
    .where(eq(inspections.buildingId, building.id))
    .all();
  const latestInspectionByUnit = new Map<string, (typeof buildingInspections)[number]>();
  for (const inspection of buildingInspections) {
    const existing = latestInspectionByUnit.get(inspection.unitRoomId);
    if (!existing || inspection.scheduledDate > existing.scheduledDate) {
      latestInspectionByUnit.set(inspection.unitRoomId, inspection);
    }
  }

  const buildingOpenIssues = db
    .select()
    .from(issues)
    .where(and(eq(issues.buildingId, building.id), ne(issues.status, "Resolved")))
    .all();
  const openIssuesByUnit = new Map<string, OpenIssueRow[]>();
  for (const issue of buildingOpenIssues) {
    const list = openIssuesByUnit.get(issue.unitRoomId) ?? [];
    list.push(issue);
    openIssuesByUnit.set(issue.unitRoomId, list);
  }

  return structuralUnits.map((unit) => {
    const latestInspection = latestInspectionByUnit.get(unit.id);
    const openIssues = sortByPriorityDesc(openIssuesByUnit.get(unit.id) ?? []);
    const topIssue = openIssues[0];

    let readinessStatus: UnitReadinessStatus;
    if (!latestInspection) {
      readinessStatus = "Not Inspected";
    } else if (latestInspection.status === "Reinspection Required") {
      readinessStatus = "Reinspection Required";
    } else if (openIssues.length === 0) {
      readinessStatus = "Ready";
    } else if (openIssues.length === 1 && !openIssues[0].moveInBlocker) {
      readinessStatus = "Provisionally Ready";
    } else {
      readinessStatus = "Needs Work";
    }

    const workCategory: UnitWorkCategory = topIssue ? categoryMap[topIssue.category] : "None";
    const assignedTeam: AssignedTeam = topIssue
      ? teamMap[topIssue.assignedTeam]
      : readinessStatus === "Not Inspected"
        ? "RA Inspection Team"
        : "Ready Team";
    const nearestDue = [...openIssues].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]?.dueDate;

    return {
      ...unit,
      identifier: unitNames.get(unit.id) ?? unit.identifier,
      readinessStatus,
      openIssueCount: openIssues.length,
      workCategory,
      assignedTeam,
      dueWindow: openIssues.length === 0 ? "Complete" : (nearestDue ?? "Unscheduled"),
      lastInspectionDate: latestInspection ? latestInspection.scheduledDate : "Not inspected",
    };
  });
}

function getReadinessScore(unit: UnitDetail) {
  const baseScoreByStatus: Record<UnitReadinessStatus, number> = {
    Ready: 100,
    "Provisionally Ready": 88,
    "Needs Work": 56,
    "Reinspection Required": 70,
    "Not Inspected": 18,
  };

  return Math.max(0, baseScoreByStatus[unit.readinessStatus] - unit.openIssueCount * 4);
}

function getReadinessChecklist(unit: UnitDetail): ReadinessChecklistItem[] {
  return [
    {
      id: `${unit.id}-check-inspection`,
      label: "First-pass inspection completed",
      complete: unit.readinessStatus !== "Not Inspected",
      blockingMoveIn: unit.readinessStatus === "Not Inspected",
    },
    {
      id: `${unit.id}-check-issues`,
      label: "Open issues cleared or assigned",
      complete: unit.openIssueCount === 0 || unit.readinessStatus === "Provisionally Ready",
      blockingMoveIn:
        unit.readinessStatus === "Needs Work" || unit.readinessStatus === "Reinspection Required",
    },
    {
      id: `${unit.id}-check-cleaning`,
      label: "Cleaning and trash review complete",
      complete: unit.workCategory !== "Cleaning" && unit.readinessStatus !== "Not Inspected",
      blockingMoveIn: unit.workCategory === "Cleaning",
    },
    {
      id: `${unit.id}-check-safety`,
      label: "Safety and maintenance blockers reviewed",
      complete: unit.workCategory !== "Safety" && unit.workCategory !== "Maintenance",
      blockingMoveIn: unit.workCategory === "Safety",
    },
    {
      id: `${unit.id}-check-approval`,
      label: "Move-in readiness approval recorded",
      complete: unit.readinessStatus === "Ready",
      blockingMoveIn: unit.readinessStatus !== "Ready",
    },
  ];
}

export function getEnrichedUnitOperationalDetail(
  building: UnitBuilding,
  unitId: string,
): UnitOperationalDetail | null {
  const units = getEnrichedBuildingUnits(building);
  const unit = units.find((candidate) => candidate.id === unitId);

  if (!unit) return null;

  const unitSpaces = db.select().from(spaces).where(eq(spaces.unitRoomId, unitId)).all();

  const unitInspections = db
    .select()
    .from(inspections)
    .where(eq(inspections.unitRoomId, unitId))
    .orderBy(desc(inspections.scheduledDate))
    .all();
  const latestInspection = unitInspections[0];

  const inspectionIds = unitInspections.map((inspection) => inspection.id);
  const allItems = inspectionIds.length
    ? db.select().from(inspectionItems).all().filter((item) => inspectionIds.includes(item.inspectionId))
    : [];
  const itemsByInspection = new Map<string, typeof allItems>();
  for (const item of allItems) {
    const list = itemsByInspection.get(item.inspectionId) ?? [];
    list.push(item);
    itemsByInspection.set(item.inspectionId, list);
  }
  const latestItemBySpace = new Map<string, (typeof allItems)[number]>();
  if (latestInspection) {
    for (const item of itemsByInspection.get(latestInspection.id) ?? []) {
      if (item.spaceId) {
        latestItemBySpace.set(item.spaceId, item);
      }
    }
  }

  const spaceDetails: UnitSpaceDetail[] = unitSpaces.map((space) => {
    const item = latestItemBySpace.get(space.id);
    const inspectionState: SpaceInspectionState = !item
      ? "Not Inspected"
      : item.status === "Failed"
        ? "Blocked"
        : item.status === "Needs Attention"
          ? "Needs Follow-Up"
          : "Passed";

    return {
      id: space.id,
      name: space.label,
      inspectionState,
      issueCount: item && (item.status === "Failed" || item.status === "Needs Attention") ? 1 : 0,
      mostRecentInspection: latestInspection ? latestInspection.scheduledDate : "Not inspected",
    };
  });
  const spaceNameById = new Map(spaceDetails.map((space) => [space.id, space.name]));

  const unitOpenIssueRows = sortByPriorityDesc(
    db
      .select()
      .from(issues)
      .where(and(eq(issues.unitRoomId, unitId), ne(issues.status, "Resolved")))
      .all(),
  );
  const openIssues: UnitOpenIssue[] = unitOpenIssueRows.map((issue) => ({
    id: issue.id,
    category: categoryMap[issue.category],
    priority: issue.priority as UnitIssuePriority,
    location: (issue.spaceId && spaceNameById.get(issue.spaceId)) ?? unit.floor,
    assignedTeam: teamMap[issue.assignedTeam],
    status: issueStatusMap[issue.status] ?? "Open",
    dueWindow: issue.dueDate,
  }));
  const moveInBlockerCount = unitOpenIssueRows.filter((issue) => issue.moveInBlocker).length;

  const inspectionHistory: UnitInspectionHistoryItem[] = unitInspections.map((inspection) => {
    const items = itemsByInspection.get(inspection.id) ?? [];
    const hasFailed = items.some((item) => item.status === "Failed");
    const hasNeedsAttention = items.some((item) => item.status === "Needs Attention");
    const result: SpaceInspectionState = hasFailed
      ? "Blocked"
      : hasNeedsAttention
        ? "Needs Follow-Up"
        : inspection.status === "Scheduled"
          ? "Not Inspected"
          : "Passed";

    return {
      id: inspection.id,
      date: inspection.scheduledDate,
      scope: inspection.inspectionType,
      result,
      notes:
        items.length === 0
          ? "No inspection items recorded yet."
          : `${items.filter((item) => item.status === "Pass").length} of ${items.length} items passed.`,
    };
  });

  // Reinspection chains: for each inspection that started a reinspection
  // cycle (nothing points to it via reinspectionOfId, but something later
  // points at it), follow reinspectionOfId forward to build the full
  // original -> reinspection -> reinspection... lineage as a timeline.
  const mostRecentReinspectionByParentId = new Map<string, (typeof unitInspections)[number]>();
  for (const inspection of unitInspections) {
    if (!inspection.reinspectionOfId) continue;
    const existing = mostRecentReinspectionByParentId.get(inspection.reinspectionOfId);
    if (!existing || inspection.scheduledDate > existing.scheduledDate) {
      mostRecentReinspectionByParentId.set(inspection.reinspectionOfId, inspection);
    }
  }

  const reinspectionChains: ReinspectionTimelineStep[][] = unitInspections
    .filter(
      (inspection) => !inspection.reinspectionOfId && mostRecentReinspectionByParentId.has(inspection.id),
    )
    .map((root) => {
      const chain: (typeof unitInspections)[number][] = [];
      let current: (typeof unitInspections)[number] | undefined = root;
      while (current) {
        chain.push(current);
        current = mostRecentReinspectionByParentId.get(current.id);
      }

      return chain.map((inspection, index) => {
        const items = itemsByInspection.get(inspection.id) ?? [];
        const progress =
          items.length === 0
            ? "no items recorded yet"
            : `${items.filter((item) => item.status === "Pass").length} of ${items.length} items passed`;

        return {
          id: inspection.id,
          label: index === 0 ? `${inspection.inspectionType} (original)` : `Reinspection ${index}`,
          description: `${inspection.status} — ${progress}.`,
          date: inspection.scheduledDate,
          complete: inspection.status === "Completed",
        };
      });
    });

  const unitTasks = db.select().from(tasks).where(eq(tasks.unitRoomId, unitId)).all();
  const assignedWork: UnitAssignedWork[] = unitTasks.map((task) => ({
    id: task.id,
    title: task.title,
    category: categoryMap[unitOpenIssueRows.find((issue) => issue.id === task.relatedIssueId)?.category ?? ""] ?? "None",
    assignedTeam: teamMap[task.assignedTeam] ?? "Pending Assignment",
    status: issueStatusMap[task.status] ?? "Open",
    dueWindow: task.dueDate,
  }));

  const recentActivity: UnitActivity[] = [
    ...unitInspections.map((inspection) => ({
      id: `activity-inspection-${inspection.id}`,
      title: "Inspection recorded",
      description: `${inspection.inspectionType} marked ${inspection.status}.`,
      time: inspection.updatedAt,
    })),
    ...unitOpenIssueRows.map((issue) => ({
      id: `activity-issue-${issue.id}`,
      title: "Issue logged",
      description: `${issue.category} issue opened, assigned to ${issue.assignedTeam}.`,
      time: issue.createdAt,
    })),
    ...unitTasks.map((task) => ({
      id: `activity-task-${task.id}`,
      title: "Task created",
      description: `${task.title} (${task.status}).`,
      time: task.createdAt,
    })),
  ]
    .sort((first, second) => second.time.localeCompare(first.time))
    .slice(0, 6);

  return {
    unit,
    readinessScore: getReadinessScore(unit),
    moveInBlockerCount,
    spaces: spaceDetails,
    openIssues,
    inspectionHistory,
    reinspectionChains,
    assignedWork,
    readinessChecklist: getReadinessChecklist(unit),
    recentActivity,
  };
}

// Graphical readiness layer (Batch 10): building-level board entries and
// portfolio totals are derived once from the same enriched units used
// elsewhere, so the readiness map, dashboard war-room section, and daily
// summary all read one consistent risk/readiness calculation.

export type BuildingReadinessBoardEntry = {
  building: UnitBuilding;
  summary: BuildingReadinessSummary;
  riskScore: number;
  readinessPercent: number;
};

export function getBuildingReadinessBoard(): BuildingReadinessBoardEntry[] {
  return getEnrichedUnitBuildings().map((building) => {
    const units = getEnrichedBuildingUnits(building);
    const summary = getBuildingReadinessSummary(units);
    const readyOrProvisional =
      summary.statusCounts.Ready + summary.statusCounts["Provisionally Ready"];

    return {
      building,
      summary,
      riskScore: getBuildingRiskScore(summary),
      readinessPercent:
        summary.totalUnits === 0
          ? 0
          : Math.round((readyOrProvisional / summary.totalUnits) * 100),
    };
  });
}

export type PortfolioReadinessTotals = {
  totalBuildings: number;
  totalUnits: number;
  readyUnits: number;
  blockerCount: number;
  openIssueCount: number;
  notInspectedUnits: number;
};

export function getPortfolioReadinessTotals(
  board: BuildingReadinessBoardEntry[],
): PortfolioReadinessTotals {
  return board.reduce<PortfolioReadinessTotals>(
    (totals, entry) => {
      totals.totalUnits += entry.summary.totalUnits;
      totals.readyUnits +=
        entry.summary.statusCounts.Ready + entry.summary.statusCounts["Provisionally Ready"];
      totals.blockerCount += entry.summary.blockerCount;
      totals.openIssueCount += entry.summary.openIssueCount;
      totals.notInspectedUnits += entry.summary.statusCounts["Not Inspected"];
      return totals;
    },
    {
      totalBuildings: board.length,
      totalUnits: 0,
      readyUnits: 0,
      blockerCount: 0,
      openIssueCount: 0,
      notInspectedUnits: 0,
    },
  );
}

export type EnrichedFloorReadiness = FloorSummary & {
  statusCounts: Record<UnitReadinessStatus, number>;
  readyUnits: number;
};

export function getEnrichedBuildingFloors(
  building: UnitBuilding,
  units: UnitDetail[],
): EnrichedFloorReadiness[] {
  const floorSummaries = getBuildingFloorSummaries(building);
  const unitsByFloor = new Map<string, UnitDetail[]>();
  for (const unit of units) {
    const list = unitsByFloor.get(unit.floor) ?? [];
    list.push(unit);
    unitsByFloor.set(unit.floor, list);
  }

  return floorSummaries.map((floor) => {
    const floorUnits = unitsByFloor.get(floor.name) ?? [];
    const statusCounts = readinessStatuses.reduce(
      (counts, status) => {
        counts[status] = floorUnits.filter((unit) => unit.readinessStatus === status).length;
        return counts;
      },
      {
        Ready: 0,
        "Provisionally Ready": 0,
        "Needs Work": 0,
        "Reinspection Required": 0,
        "Not Inspected": 0,
      } satisfies Record<UnitReadinessStatus, number>,
    );

    return {
      ...floor,
      statusCounts,
      readyUnits: statusCounts.Ready + statusCounts["Provisionally Ready"],
    };
  });
}
