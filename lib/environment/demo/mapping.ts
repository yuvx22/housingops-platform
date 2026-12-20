import { and, desc, eq, ne } from "drizzle-orm";

import * as schema from "@/db/schema";
import type {
  AssignedTeam,
  FloorSummary,
  IssuePriority,
  IssueStatus,
  ReadinessChecklistItem,
  ReinspectionTimelineStep,
  SpaceInspectionState,
  UnitActivity,
  UnitAssignedWork,
  UnitBuilding,
  UnitDetail,
  UnitInspectionHistoryItem,
  UnitOpenIssue,
  UnitOperationalDetail,
  UnitReadinessStatus,
  UnitSpaceDetail,
  UnitWorkCategory,
} from "@/data/units";
import type { DemoDb } from "@/lib/blueprint/demoDb";
import type { EnrichedFloorReadiness } from "@/lib/queries/units";

// Maps Blueprint-compiled demo.db rows into the SAME canonical UnitBuilding/
// UnitDetail/UnitOperationalDetail shapes lib/queries/units.ts produces for
// Bayview (Sprint 23, Section 7) -- so the existing Units/Readiness UI
// components render either source unmodified. This intentionally
// duplicates some of that file's readiness-derivation logic rather than
// sharing a generic factory across a very different key/id shape and a very
// different structural source; see docs/architecture/ENVIRONMENT_ABSTRACTION.md
// for why that tradeoff was made in this sprint.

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

const issueStatusMap: Record<string, IssueStatus> = {
  Open: "Open",
  Assigned: "Assigned",
  "In Progress": "In Progress",
  "Waiting for Vendor": "In Progress",
  "Reinspection Required": "Ready for Reinspection",
};

function priorityRank(priority: string) {
  return { Urgent: 4, High: 3, Medium: 2, Low: 1 }[priority] ?? 0;
}

export type DemoBuildingRow = {
  id: string;
  organizationId: string;
  locationId: string;
  housingAreaId: string;
  displayName: string;
  buildingType: (typeof schema.buildingTypeValues)[number];
  sourceConfidence: (typeof schema.sourceConfidenceValues)[number];
  locationName: string;
  housingAreaName: string;
};

function housingTypeForBuildingType(buildingType: string): UnitBuilding["housingType"] {
  if (buildingType === "residence_hall") return "Residence Halls";
  return "Apartments";
}

export function loadDemoBuildingRows(db: DemoDb, organizationId: string): DemoBuildingRow[] {
  const buildings = db.select().from(schema.buildings).where(eq(schema.buildings.organizationId, organizationId)).all();
  const locations = new Map(db.select().from(schema.locations).all().map((l) => [l.id, l.name]));
  const housingAreas = new Map(db.select().from(schema.housingAreas).all().map((h) => [h.id, h.name]));

  return buildings.map((building) => ({
    id: building.id,
    organizationId: building.organizationId,
    locationId: building.locationId,
    housingAreaId: building.housingAreaId,
    displayName: building.displayName,
    buildingType: building.buildingType,
    sourceConfidence: building.sourceConfidence,
    locationName: locations.get(building.locationId) ?? "Unknown location",
    housingAreaName: housingAreas.get(building.housingAreaId) ?? "Unknown property",
  }));
}

export type DemoFloorPlanInfo = {
  id: string;
  key: string;
  displayName: string;
  capacity: number | null;
  spaceTemplates: (typeof schema.floorPlanSpaceTemplates.$inferSelect)[];
};

export function loadDemoFloorPlans(db: DemoDb, organizationId: string): Map<string, DemoFloorPlanInfo> {
  const floorPlans = db.select().from(schema.floorPlans).where(eq(schema.floorPlans.organizationId, organizationId)).all();
  const templates = db.select().from(schema.floorPlanSpaceTemplates).all();
  const templatesByFloorPlanId = new Map<string, (typeof schema.floorPlanSpaceTemplates.$inferSelect)[]>();
  for (const template of templates) {
    const list = templatesByFloorPlanId.get(template.floorPlanId) ?? [];
    list.push(template);
    templatesByFloorPlanId.set(template.floorPlanId, list);
  }

  const byKey = new Map<string, DemoFloorPlanInfo>();
  for (const floorPlan of floorPlans) {
    byKey.set(floorPlan.key, {
      id: floorPlan.id,
      key: floorPlan.key,
      displayName: floorPlan.displayName,
      capacity: floorPlan.capacity,
      spaceTemplates: (templatesByFloorPlanId.get(floorPlan.id) ?? []).sort((a, b) => a.order - b.order),
    });
  }
  return byKey;
}

export function loadTerminologyMap(db: DemoDb, organizationId: string): Map<string, string> {
  const rows = db.select().from(schema.terminologyMappings).where(eq(schema.terminologyMappings.organizationId, organizationId)).all();
  return new Map(rows.map((row) => [row.standardTerm.toLowerCase(), row.displayLabel]));
}

function parseAliases(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function buildUnitBuilding(
  row: DemoBuildingRow,
  organizationName: string,
  totalUnits: number,
  standardLabelCount: number,
  floorCount: number,
  floorPlanMix: Partial<Record<string, number>>,
  readyUnits: number,
  needsWorkUnits: number,
  notInspectedUnits: number,
): UnitBuilding {
  return {
    id: row.id,
    campus: organizationName,
    location: row.locationName,
    housingArea: row.housingAreaName,
    housingType: housingTypeForBuildingType(row.buildingType),
    buildingType: row.buildingType,
    sourceConfidence: row.sourceConfidence,
    name: row.displayName,
    totalUnits,
    standardLabelCount,
    floorCount,
    commonSpaceCount: 0,
    sharedRelationshipCount: 0,
    floorPlanMix,
    readyUnits,
    needsWorkUnits,
    notInspectedUnits,
  };
}

export type DemoUnitRow = typeof schema.unitRooms.$inferSelect;

export function deriveUnitReadiness(
  db: DemoDb,
  unit: DemoUnitRow,
): { status: UnitReadinessStatus; openIssues: (typeof schema.issues.$inferSelect)[]; latestInspection: typeof schema.inspections.$inferSelect | undefined } {
  const unitInspections = db
    .select()
    .from(schema.inspections)
    .where(eq(schema.inspections.unitRoomId, unit.id))
    .orderBy(desc(schema.inspections.scheduledDate))
    .all();
  const latestInspection = unitInspections[0];

  const openIssues = db
    .select()
    .from(schema.issues)
    .where(and(eq(schema.issues.unitRoomId, unit.id), ne(schema.issues.status, "Resolved")))
    .all()
    .sort((a, b) => priorityRank(b.priority) - priorityRank(a.priority));

  let status: UnitReadinessStatus;
  if (!latestInspection) {
    status = "Not Inspected";
  } else if (latestInspection.status === "Reinspection Required") {
    status = "Reinspection Required";
  } else if (openIssues.length === 0) {
    status = "Ready";
  } else if (openIssues.length === 1 && !openIssues[0].moveInBlocker) {
    status = "Provisionally Ready";
  } else {
    status = "Needs Work";
  }

  return { status, openIssues, latestInspection };
}

export function buildUnitDetail(
  db: DemoDb,
  unit: DemoUnitRow,
  buildingId: string,
  floorLabel: string,
  floorPlanLabel: string,
  roomLabels: string[],
): UnitDetail {
  const { status, openIssues, latestInspection } = deriveUnitReadiness(db, unit);
  const topIssue = openIssues[0];
  const workCategory: UnitWorkCategory = topIssue ? categoryMap[topIssue.category] : "None";
  const assignedTeam: AssignedTeam = topIssue
    ? teamMap[topIssue.assignedTeam]
    : status === "Not Inspected"
      ? "RA Inspection Team"
      : "Ready Team";
  const nearestDue = [...openIssues].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]?.dueDate;

  return {
    id: unit.id,
    buildingId,
    identifier: unit.displayName,
    floor: floorLabel,
    layoutType: floorPlanLabel,
    roomLabels,
    readinessStatus: status,
    openIssueCount: openIssues.length,
    workCategory,
    assignedTeam,
    dueWindow: openIssues.length === 0 ? "Complete" : (nearestDue ?? "Unscheduled"),
    lastInspectionDate: latestInspection ? latestInspection.scheduledDate : "Not inspected",
  };
}

export function getReadinessScore(unit: UnitDetail): number {
  const baseScoreByStatus: Record<UnitReadinessStatus, number> = {
    Ready: 100,
    "Provisionally Ready": 88,
    "Needs Work": 56,
    "Reinspection Required": 70,
    "Not Inspected": 18,
  };
  return Math.max(0, baseScoreByStatus[unit.readinessStatus] - unit.openIssueCount * 4);
}

export function getReadinessChecklist(unit: UnitDetail): ReadinessChecklistItem[] {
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
      blockingMoveIn: unit.readinessStatus === "Needs Work" || unit.readinessStatus === "Reinspection Required",
    },
    {
      id: `${unit.id}-check-approval`,
      label: "Move-in readiness approval recorded",
      complete: unit.readinessStatus === "Ready",
      blockingMoveIn: unit.readinessStatus !== "Ready",
    },
  ];
}

// Physical `spaces` rows store the space's label exactly as compiled (the
// Blueprint's raw display_label, e.g. "Bedroom A") -- terminology
// substitution (Section 6's core proof: "Bedroom A" -> "Bed Space A") is
// applied at READ time here via this raw-label -> current-display-label
// map, built by the caller from this unit's floor plan's own space
// templates, never stored denormalized on the physical row.
export function buildUnitOperationalDetail(
  db: DemoDb,
  unit: UnitDetail,
  displayLabelByRawLabel: Map<string, string> = new Map(),
): UnitOperationalDetail {
  const unitSpaces = db.select().from(schema.spaces).where(eq(schema.spaces.unitRoomId, unit.id)).all();

  const unitInspections = db
    .select()
    .from(schema.inspections)
    .where(eq(schema.inspections.unitRoomId, unit.id))
    .orderBy(desc(schema.inspections.scheduledDate))
    .all();
  const latestInspection = unitInspections[0];

  const inspectionIds = new Set(unitInspections.map((i) => i.id));
  const allItems = inspectionIds.size
    ? db.select().from(schema.inspectionItems).all().filter((item) => inspectionIds.has(item.inspectionId))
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
      if (item.spaceId) latestItemBySpace.set(item.spaceId, item);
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
      name: displayLabelByRawLabel.get(space.label) ?? space.label,
      inspectionState,
      issueCount: item && (item.status === "Failed" || item.status === "Needs Attention") ? 1 : 0,
      mostRecentInspection: latestInspection ? latestInspection.scheduledDate : "Not inspected",
    };
  });
  const spaceNameById = new Map(spaceDetails.map((s) => [s.id, s.name]));

  const unitOpenIssueRows = db
    .select()
    .from(schema.issues)
    .where(and(eq(schema.issues.unitRoomId, unit.id), ne(schema.issues.status, "Resolved")))
    .all()
    .sort((a, b) => priorityRank(b.priority) - priorityRank(a.priority));

  const openIssues: UnitOpenIssue[] = unitOpenIssueRows.map((issue) => ({
    id: issue.id,
    category: categoryMap[issue.category],
    priority: issue.priority as IssuePriority,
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

  const reinspectionChains: ReinspectionTimelineStep[][] = [];

  const recentActivity: UnitActivity[] = unitInspections
    .map((inspection) => ({
      id: `activity-inspection-${inspection.id}`,
      title: "Inspection recorded",
      description: `${inspection.inspectionType} marked ${inspection.status}.`,
      time: inspection.updatedAt,
    }))
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 6);

  const assignedWork: UnitAssignedWork[] = [];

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

export function buildEnrichedFloors(
  db: DemoDb,
  building: UnitBuilding,
  units: UnitDetail[],
  floorRows: (typeof schema.floors.$inferSelect)[],
): EnrichedFloorReadiness[] {
  const unitsByFloorLabel = new Map<string, UnitDetail[]>();
  for (const unit of units) {
    const list = unitsByFloorLabel.get(unit.floor) ?? [];
    list.push(unit);
    unitsByFloorLabel.set(unit.floor, list);
  }

  const floorSummaries: FloorSummary[] = floorRows.map((floor) => {
    const floorUnits = unitsByFloorLabel.get(floor.displayName) ?? [];
    return {
      id: floor.id,
      name: floor.displayName,
      unitCount: floorUnits.length,
      commonSpaceCount: 0,
    };
  });

  return floorSummaries.map((floor) => {
    const floorUnits = unitsByFloorLabel.get(floor.name) ?? [];
    const statusCounts: Record<UnitReadinessStatus, number> = {
      Ready: 0,
      "Provisionally Ready": 0,
      "Needs Work": 0,
      "Reinspection Required": 0,
      "Not Inspected": 0,
    };
    for (const unit of floorUnits) statusCounts[unit.readinessStatus] += 1;

    return {
      ...floor,
      statusCounts,
      readyUnits: statusCounts.Ready + statusCounts["Provisionally Ready"],
    };
  });
}

export { parseAliases };
