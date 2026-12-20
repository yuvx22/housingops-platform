import {
  getRealInventoryBuildings,
  type RealInventoryBuilding,
  type RealInventorySourceConfidence,
  type RealInventoryUnit,
} from "@/core/inventory/import/real-inventory-template";
import type { SanitizedFloorPlanCode } from "@/core/inventory/import/types";

// Widened from a closed string-literal union (Sprint 23) so a Blueprint
// demo environment's own property/location grouping can reuse this exact
// type -- these values are grouping/display keys, never exhaustively
// switched on, so widening to `string` is a safe, backward-compatible
// change (every existing "Harborview"/"Crestline Village" literal still
// satisfies it).
export type UnitLocation = string;

export type HousingType =
  | "Residence Halls"
  | "Apartments"
  | "Crestline Village";

export type UnitBuilding = {
  id: string;
  // Widened from the "Bayview Housing" literal (Sprint 23) for the same
  // reason as UnitLocation above -- a Blueprint demo environment's
  // organization name goes here instead.
  campus: string;
  location: UnitLocation;
  // Widened from the closed 3-value Bayview union to `string` (Sprint 23)
  // for the same reason as UnitLocation/campus above.
  housingArea: string;
  housingType: HousingType;
  buildingType: RealInventoryBuilding["buildingType"];
  sourceConfidence: RealInventorySourceConfidence;
  name: string;
  totalUnits: number;
  standardLabelCount: number;
  floorCount: number;
  commonSpaceCount: number;
  sharedRelationshipCount: number;
  // Widened key type from SanitizedFloorPlanCode to `string` (Sprint 23) so
  // a Blueprint demo environment's own floor-plan keys (e.g. "2x2-suite")
  // fit the same field -- values are only ever iterated generically
  // (Object.entries), never exhaustively switched on by key.
  floorPlanMix: Partial<Record<string, number>>;
  readyUnits: number;
  needsWorkUnits: number;
  notInspectedUnits: number;
};

export type UnitReadinessStatus =
  | "Ready"
  | "Provisionally Ready"
  | "Needs Work"
  | "Reinspection Required"
  | "Not Inspected";

export type UnitWorkCategory =
  | "None"
  | "Maintenance"
  | "Cleaning"
  | "Paint"
  | "Pest"
  | "Plumbing"
  | "Mold"
  | "Furniture"
  | "Appliance"
  | "Safety";

export type AssignedTeam =
  | "Ready Team"
  | "RA Inspection Team"
  | "Maintenance"
  | "Housekeeping"
  | "Paint Crew"
  | "Vendor Escort"
  | "Pending Assignment";

export type UnitDetail = {
  id: string;
  buildingId: string;
  identifier: string;
  floor: string;
  layoutType: string;
  roomLabels: string[];
  readinessStatus: UnitReadinessStatus;
  openIssueCount: number;
  workCategory: UnitWorkCategory;
  assignedTeam: AssignedTeam;
  dueWindow: string;
  lastInspectionDate: string;
};

export type SpaceInspectionState =
  | "Passed"
  | "Needs Follow-Up"
  | "Blocked"
  | "Not Inspected";

export type UnitSpaceDetail = {
  id: string;
  name: string;
  inspectionState: SpaceInspectionState;
  issueCount: number;
  mostRecentInspection: string;
};

export type IssuePriority = "Low" | "Medium" | "High" | "Urgent";

export type IssueStatus =
  | "Open"
  | "Assigned"
  | "In Progress"
  | "Ready for Reinspection";

export type UnitOpenIssue = {
  id: string;
  category: UnitWorkCategory;
  priority: IssuePriority;
  location: string;
  assignedTeam: AssignedTeam;
  status: IssueStatus;
  dueWindow: string;
};

export type UnitInspectionHistoryItem = {
  id: string;
  date: string;
  scope: string;
  result: SpaceInspectionState;
  notes: string;
};

export type UnitAssignedWork = {
  id: string;
  title: string;
  category: UnitWorkCategory;
  assignedTeam: AssignedTeam;
  status: IssueStatus;
  dueWindow: string;
};

export type ReadinessChecklistItem = {
  id: string;
  label: string;
  complete: boolean;
  blockingMoveIn: boolean;
};

export type UnitActivity = {
  id: string;
  title: string;
  description: string;
  time: string;
};

export type ReinspectionTimelineStep = {
  id: string;
  label: string;
  description: string;
  date: string;
  complete: boolean;
};

export type UnitOperationalDetail = {
  unit: UnitDetail;
  readinessScore: number;
  moveInBlockerCount: number;
  spaces: UnitSpaceDetail[];
  openIssues: UnitOpenIssue[];
  inspectionHistory: UnitInspectionHistoryItem[];
  reinspectionChains: ReinspectionTimelineStep[][];
  assignedWork: UnitAssignedWork[];
  readinessChecklist: ReadinessChecklistItem[];
  recentActivity: UnitActivity[];
};

function getStableNumber(value: string) {
  return Array.from(value).reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
}

function getRealBuildingUnits(building: RealInventoryBuilding) {
  return building.floors.flatMap((floor) => floor.units);
}

function getUnitLabelCount(unit: RealInventoryUnit) {
  const normalizedLabels = unit.rooms.filter((room) =>
    ["A", "B", "C", "D"].includes(room.label),
  );

  if (normalizedLabels.length > 0) {
    return normalizedLabels.length;
  }

  return unit.rooms.reduce(
    (total, room) => total + (room.sourceLabels?.length ?? 1),
    0,
  );
}

function getUnitRoomLabels(unit: RealInventoryUnit) {
  const labels = unit.rooms.flatMap((room) => {
    if (["A", "B", "C", "D"].includes(room.label)) {
      return [room.label];
    }

    return room.sourceLabels ?? [room.label];
  });

  return Array.from(new Set(labels));
}

function getSharedRelationshipCount(building: RealInventoryBuilding) {
  return new Set(
    getRealBuildingUnits(building)
      .map((unit) => unit.sharedBathGroupId)
      .filter(Boolean),
  ).size;
}

function getFloorPlanMix(building: RealInventoryBuilding) {
  return getRealBuildingUnits(building).reduce<
    Partial<Record<SanitizedFloorPlanCode, number>>
  >((mix, unit) => {
    mix[unit.floorPlanCode] = (mix[unit.floorPlanCode] ?? 0) + getUnitLabelCount(unit);
    return mix;
  }, {});
}

function getHousingType(building: RealInventoryBuilding): HousingType {
  if (building.housingArea === "Harborview Apartments") {
    return "Apartments";
  }

  if (building.housingArea === "Harborview Residence Halls") {
    return "Residence Halls";
  }

  return "Crestline Village";
}

function getStatusForUnitId(unitId: string): UnitReadinessStatus {
  const bucket = getStableNumber(unitId) % 100;

  if (bucket < 42) {
    return "Ready";
  }

  if (bucket < 54) {
    return "Provisionally Ready";
  }

  if (bucket < 74) {
    return "Needs Work";
  }

  if (bucket < 86) {
    return "Reinspection Required";
  }

  return "Not Inspected";
}

function createUnitBuildingFromReal(building: RealInventoryBuilding): UnitBuilding {
  const units = getRealBuildingUnits(building);
  const statusCounts = units.reduce(
    (counts, unit) => {
      counts[getStatusForUnitId(unit.id)] += 1;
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
  const readyUnits = statusCounts.Ready + statusCounts["Provisionally Ready"];
  const needsWorkUnits =
    statusCounts["Needs Work"] + statusCounts["Reinspection Required"];

  return {
    id: building.id,
    campus: "Bayview Housing",
    location: building.location,
    housingArea: building.housingArea,
    housingType: getHousingType(building),
    buildingType: building.buildingType,
    sourceConfidence: building.sourceConfidence,
    name: building.displayName,
    totalUnits: units.length,
    standardLabelCount: units.reduce(
      (total, unit) => total + getUnitLabelCount(unit),
      0,
    ),
    floorCount: building.floors.length,
    commonSpaceCount: building.floors.reduce(
      (total, floor) => total + (floor.commonSpaces?.length ?? 0),
      0,
    ),
    sharedRelationshipCount: getSharedRelationshipCount(building),
    floorPlanMix: getFloorPlanMix(building),
    readyUnits,
    needsWorkUnits,
    notInspectedUnits: statusCounts["Not Inspected"],
  };
}

export const unitBuildings: UnitBuilding[] = getRealInventoryBuildings().map(
  createUnitBuildingFromReal,
);

export const readinessStatuses: UnitReadinessStatus[] = [
  "Ready",
  "Provisionally Ready",
  "Needs Work",
  "Reinspection Required",
  "Not Inspected",
];

export const workCategories: UnitWorkCategory[] = [
  "None",
  "Maintenance",
  "Cleaning",
  "Paint",
  "Pest",
  "Plumbing",
  "Mold",
  "Furniture",
  "Appliance",
  "Safety",
];

const activeWorkCategories: Exclude<UnitWorkCategory, "None">[] = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Pest",
  "Plumbing",
  "Mold",
  "Furniture",
  "Appliance",
  "Safety",
];

const assignedTeamsByCategory: Record<UnitWorkCategory, AssignedTeam> = {
  None: "Ready Team",
  Maintenance: "Maintenance",
  Cleaning: "Housekeeping",
  Paint: "Paint Crew",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance",
  Mold: "Vendor Escort",
  Furniture: "Maintenance",
  Appliance: "Maintenance",
  Safety: "RA Inspection Team",
};

const dueWindows = [
  "Today",
  "Tomorrow",
  "48 hours",
  "This week",
  "Before reinspection",
] as const;

const inspectionDates = [
  "2026-06-18",
  "2026-06-21",
  "2026-06-24",
  "2026-06-27",
  "2026-07-01",
  "2026-07-05",
] as const;

export type BuildingReadinessSummary = {
  totalUnits: number;
  inspectedUnits: number;
  openIssueCount: number;
  blockerCount: number;
  statusCounts: Record<UnitReadinessStatus, number>;
  categoryCounts: Record<UnitWorkCategory, number>;
};

function getWorkCategoryForUnit(
  unitIndex: number,
  status: UnitReadinessStatus,
): UnitWorkCategory {
  if (status === "Ready" || status === "Not Inspected") {
    return "None";
  }

  return activeWorkCategories[unitIndex % activeWorkCategories.length];
}

function getOpenIssueCount(
  unitIndex: number,
  status: UnitReadinessStatus,
): number {
  if (status === "Ready" || status === "Not Inspected") {
    return 0;
  }

  if (status === "Provisionally Ready") {
    return 1;
  }

  return (unitIndex % 3) + 1;
}

function getAssignedTeamForUnit(
  unitIndex: number,
  status: UnitReadinessStatus,
  workCategory: UnitWorkCategory,
): AssignedTeam {
  if (status === "Not Inspected") {
    return "RA Inspection Team";
  }

  if (status === "Reinspection Required" && unitIndex % 2 === 0) {
    return "Pending Assignment";
  }

  return assignedTeamsByCategory[workCategory];
}

function getDueWindowForUnit(
  unitIndex: number,
  status: UnitReadinessStatus,
): string {
  if (status === "Ready") {
    return "Complete";
  }

  if (status === "Not Inspected") {
    return dueWindows[unitIndex % 2];
  }

  return dueWindows[unitIndex % dueWindows.length];
}

export function getUnitBuildingById(buildingId: string) {
  return unitBuildings.find((building) => building.id === buildingId);
}

function getRealBuildingById(buildingId: string) {
  return getRealInventoryBuildings().find((building) => building.id === buildingId);
}

function getRealInventoryUnitFloorName(
  building: RealInventoryBuilding,
  unit: RealInventoryUnit,
) {
  return (
    building.floors.find((floor) => floor.id === unit.floorId)?.displayName ??
    "Unassigned floor"
  );
}

function getUnitLayoutType(unit: RealInventoryUnit) {
  if (unit.sharedBathGroupId && unit.floorPlanCode === "Shared Bathroom") {
    return "Suite / Shared Bathroom";
  }

  return unit.floorPlanCode;
}

export function getBuildingUnits(building: UnitBuilding): UnitDetail[] {
  const realBuilding = getRealBuildingById(building.id);

  if (!realBuilding) {
    return [];
  }

  return getRealBuildingUnits(realBuilding).map((inventoryUnit, index) => {
    const status = getStatusForUnitId(inventoryUnit.id);
    const workCategory = getWorkCategoryForUnit(index, status);

    return {
      id: inventoryUnit.id,
      buildingId: building.id,
      identifier: inventoryUnit.displayName,
      floor: getRealInventoryUnitFloorName(realBuilding, inventoryUnit),
      layoutType: getUnitLayoutType(inventoryUnit),
      roomLabels: getUnitRoomLabels(inventoryUnit),
      readinessStatus: status,
      openIssueCount: getOpenIssueCount(index, status),
      workCategory,
      assignedTeam: getAssignedTeamForUnit(index, status, workCategory),
      dueWindow: getDueWindowForUnit(index, status),
      lastInspectionDate:
        status === "Not Inspected"
          ? "Not inspected"
          : inspectionDates[index % inspectionDates.length],
    };
  });
}

export function getUnitById(building: UnitBuilding, unitId: string) {
  return getBuildingUnits(building).find((unit) => unit.id === unitId);
}

export function getBuildingRiskScore(summary: BuildingReadinessSummary): number {
  return (
    summary.blockerCount * 3 +
    summary.openIssueCount +
    summary.statusCounts["Not Inspected"]
  );
}

export type FloorSummary = {
  id: string;
  name: string;
  unitCount: number;
  commonSpaceCount: number;
};

export function getBuildingFloorSummaries(building: UnitBuilding): FloorSummary[] {
  const realBuilding = getRealBuildingById(building.id);

  if (!realBuilding) {
    return [];
  }

  return realBuilding.floors.map((floor) => ({
    id: floor.id,
    name: floor.displayName,
    unitCount: floor.units.length,
    commonSpaceCount: floor.commonSpaces?.length ?? 0,
  }));
}

export function getBuildingReadinessSummary(
  units: UnitDetail[],
): BuildingReadinessSummary {
  return units.reduce<BuildingReadinessSummary>(
    (summary, unit) => {
      summary.statusCounts[unit.readinessStatus] += 1;
      summary.categoryCounts[unit.workCategory] += 1;
      summary.openIssueCount += unit.openIssueCount;

      if (unit.readinessStatus !== "Not Inspected") {
        summary.inspectedUnits += 1;
      }

      if (
        unit.readinessStatus === "Needs Work" ||
        unit.readinessStatus === "Reinspection Required"
      ) {
        summary.blockerCount += 1;
      }

      return summary;
    },
    {
      totalUnits: units.length,
      inspectedUnits: 0,
      openIssueCount: 0,
      blockerCount: 0,
      statusCounts: {
        Ready: 0,
        "Provisionally Ready": 0,
        "Needs Work": 0,
        "Reinspection Required": 0,
        "Not Inspected": 0,
      },
      categoryCounts: {
        None: 0,
        Maintenance: 0,
        Cleaning: 0,
        Paint: 0,
        Pest: 0,
        Plumbing: 0,
        Mold: 0,
        Furniture: 0,
        Appliance: 0,
        Safety: 0,
      },
    },
  );
}
