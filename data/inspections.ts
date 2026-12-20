import { getInventorySpaceNames } from "./inventory-selection";
import { getBuildingUnits, unitBuildings, type UnitBuilding, type UnitDetail } from "./units";

export type InspectionType =
  | "Checkout Inspection"
  | "Initial Turn Inspection"
  | "Reinspection"
  | "Final Walkthrough";

export type InspectionItemStatus =
  | "Pass"
  | "Needs Attention"
  | "Failed"
  | "Not Applicable";

export type InspectionIssueCategory =
  | "Maintenance"
  | "Cleaning"
  | "Paint"
  | "Pest"
  | "Plumbing"
  | "Mold/Moisture"
  | "Furniture"
  | "Appliance"
  | "Safety"
  | "Other";

export type InspectionPriority = "Low" | "Medium" | "High" | "Urgent";

export type MockInspector = {
  id: string;
  name: string;
  role: string;
};

export type InspectionTemplateItem = {
  id: string;
  label: string;
  guidance: string;
};

export type InspectionTemplateSpace = {
  id: string;
  name: string;
  // Alternate names Jarvis should also recognize as referring to this same
  // space (Sprint 23, Section 10) -- e.g. a Blueprint demo environment's
  // "Bedroom A" alias for its renamed "Bed Space A" display label. Always
  // undefined/empty for Bayview's own createSpace() below.
  aliases?: string[];
  items: InspectionTemplateItem[];
};

export type InspectionItemResponse = {
  status: InspectionItemStatus | "";
  notes: string;
  issueCategory: InspectionIssueCategory | "";
  priority: InspectionPriority;
  photoPlaceholder: boolean;
  moveInBlocker: boolean;
};

export type MockInspectionStatus =
  | "Scheduled"
  | "In Progress"
  | "Completed"
  | "Reinspection Required";

export type MockInspectionItem = {
  id: string;
  spaceName: string;
  label: string;
  status: InspectionItemStatus;
  issueCategory: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

export type MockInspectionSection = {
  id: string;
  name: string;
  items: MockInspectionItem[];
};

export type MockInspectionRecord = {
  id: string;
  location: string;
  housingArea: string;
  buildingId: string;
  buildingName: string;
  unitId: string;
  unitIdentifier: string;
  layoutType: string;
  inspectionType: InspectionType;
  status: MockInspectionStatus;
  inspectorName: string;
  inspectorTeam: string;
  scheduledDate: string;
  lastUpdated: string;
  totalItemCount: number;
  completedItemCount: number;
  passCount: number;
  needsAttentionCount: number;
  failedItemCount: number;
  notApplicableCount: number;
  blockerCount: number;
};

export type MockInspectionDetail = MockInspectionRecord & {
  sections: MockInspectionSection[];
};

export const inspectionTypes: InspectionType[] = [
  "Checkout Inspection",
  "Initial Turn Inspection",
  "Reinspection",
  "Final Walkthrough",
];

export const inspectionIssueCategories: InspectionIssueCategory[] = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Pest",
  "Plumbing",
  "Mold/Moisture",
  "Furniture",
  "Appliance",
  "Safety",
  "Other",
];

export const inspectionPriorities: InspectionPriority[] = [
  "Low",
  "Medium",
  "High",
  "Urgent",
];

export const mockInspectors: MockInspector[] = [
  { id: "inspector-ra-team", name: "RA Inspection Team", role: "Student staff" },
  { id: "inspector-ops-lead", name: "Operations Lead", role: "Coordinator" },
  { id: "inspector-maintenance", name: "Maintenance Lead", role: "Facilities" },
  { id: "inspector-housekeeping", name: "Housekeeping Lead", role: "Vendor coordination" },
];

const sharedInspectionItems: InspectionTemplateItem[] = [
  {
    id: "cleanliness",
    label: "Cleanliness",
    guidance: "Check surfaces, floors, trash, residue, and turn-ready condition.",
  },
  {
    id: "damage",
    label: "Visible damage",
    guidance: "Record damage to walls, doors, flooring, fixtures, or furniture.",
  },
  {
    id: "fixtures",
    label: "Fixtures and equipment",
    guidance: "Confirm fixtures, appliances, outlets, lighting, and hardware.",
  },
];

function createSpace(name: string): InspectionTemplateSpace {
  const spaceId = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/(^-|-$)/g, "");

  return {
    id: spaceId,
    name,
    items: sharedInspectionItems.map((item) => ({
      ...item,
      id: `${spaceId}-${item.id}`,
    })),
  };
}

export function getInspectionSpaceNames(unit: UnitDetail): string[] {
  return getInventorySpaceNames(unit);
}

export function getInspectionTemplate(unit: UnitDetail): InspectionTemplateSpace[] {
  return getInspectionSpaceNames(unit).map(createSpace);
}

export function createEmptyInspectionResponses(
  spaces: InspectionTemplateSpace[],
): Record<string, InspectionItemResponse> {
  return spaces.reduce<Record<string, InspectionItemResponse>>(
    (responses, space) => {
      space.items.forEach((item) => {
        responses[item.id] = {
          status: "",
          notes: "",
          issueCategory: "",
          priority: "Medium",
          photoPlaceholder: false,
          moveInBlocker: false,
        };
      });

      return responses;
    },
    {},
  );
}

const mockInspectionTargets = [
  {
    buildingId: "harborview-apartments-building-0",
    unitIdentifier: "Unit 0-001",
    inspectionType: "Initial Turn Inspection",
    status: "Completed",
    inspectorName: "RA Inspection Team",
    inspectorTeam: "Student staff",
    scheduledDate: "2026-07-08",
    lastUpdated: "2026-07-08",
  },
  {
    buildingId: "harborview-residence-halls-anchor",
    unitIdentifier: "Aspen Room 10101",
    inspectionType: "Reinspection",
    status: "Reinspection Required",
    inspectorName: "Operations Lead",
    inspectorTeam: "Coordinator",
    scheduledDate: "2026-07-09",
    lastUpdated: "2026-07-10",
  },
  {
    buildingId: "harborview-residence-halls-bayside",
    unitIdentifier: "Birchwood Room 5102",
    inspectionType: "Final Walkthrough",
    status: "In Progress",
    inspectorName: "Maintenance Lead",
    inspectorTeam: "Facilities",
    scheduledDate: "2026-07-10",
    lastUpdated: "2026-07-10",
  },
  {
    buildingId: "harborview-residence-halls-harbor",
    unitIdentifier: "Fairview Room 3101",
    inspectionType: "Checkout Inspection",
    status: "Completed",
    inspectorName: "Housekeeping Lead",
    inspectorTeam: "Vendor coordination",
    scheduledDate: "2026-07-08",
    lastUpdated: "2026-07-09",
  },
  {
    buildingId: "crestline-village-mv-building-01",
    unitIdentifier: "Unit 1101",
    inspectionType: "Initial Turn Inspection",
    status: "Scheduled",
    inspectorName: "RA Inspection Team",
    inspectorTeam: "Student staff",
    scheduledDate: "2026-07-11",
    lastUpdated: "2026-07-10",
  },
] satisfies Array<{
  buildingId: string;
  unitIdentifier: string;
  inspectionType: InspectionType;
  status: MockInspectionStatus;
  inspectorName: string;
  inspectorTeam: string;
  scheduledDate: string;
  lastUpdated: string;
}>;

const generatedInspectionStatuses: MockInspectionStatus[] = [
  "Scheduled",
  "In Progress",
  "Completed",
  "Reinspection Required",
];

const generatedInspectionTypes: InspectionType[] = [
  "Initial Turn Inspection",
  "Checkout Inspection",
  "Final Walkthrough",
  "Reinspection",
];

const generatedIssueCategories: InspectionIssueCategory[] = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Plumbing",
  "Furniture",
  "Safety",
];

function getTargetUnit(buildingId: string, unitIdentifier: string) {
  const building = unitBuildings.find((candidate) => candidate.id === buildingId);
  const unit = building
    ? getBuildingUnits(building).find(
        (candidate) => candidate.identifier === unitIdentifier,
      )
    : undefined;

  return building && unit ? { building, unit } : undefined;
}

function createInspectionItem(
  item: InspectionTemplateItem,
  spaceName: string,
  inspectionIndex: number,
  itemIndex: number,
  status: MockInspectionStatus,
): MockInspectionItem {
  const statusCycle: InspectionItemStatus[] =
    status === "Scheduled"
      ? ["Not Applicable", "Not Applicable", "Not Applicable"]
      : status === "In Progress"
        ? ["Pass", "Needs Attention", "Not Applicable"]
        : status === "Reinspection Required"
          ? ["Failed", "Needs Attention", "Pass"]
          : ["Pass", "Pass", "Failed"];
  const itemStatus = statusCycle[(inspectionIndex + itemIndex) % statusCycle.length];
  const hasIssue =
    itemStatus === "Failed" || itemStatus === "Needs Attention";
  const issueCategory = hasIssue
    ? generatedIssueCategories[
        (inspectionIndex + itemIndex) % generatedIssueCategories.length
      ]
    : "";
  const moveInBlocker =
    itemStatus === "Failed" && (inspectionIndex + itemIndex) % 2 === 0;

  return {
    id: `${item.id}-mock-${inspectionIndex}`,
    spaceName,
    label: item.label,
    status: itemStatus,
    issueCategory,
    priority: moveInBlocker ? "Urgent" : hasIssue ? "High" : "Medium",
    moveInBlocker,
    notes: hasIssue
      ? `${spaceName} ${item.label.toLowerCase()} needs supervisor follow-up.`
      : `${spaceName} ${item.label.toLowerCase()} checked in mock workflow.`,
  };
}

function createInspectionDetail(
  building: UnitBuilding,
  unit: UnitDetail,
  index: number,
  overrides?: Partial<
    Pick<
      MockInspectionRecord,
      | "inspectionType"
      | "status"
      | "inspectorName"
      | "inspectorTeam"
      | "scheduledDate"
      | "lastUpdated"
    >
  >,
): MockInspectionDetail {
  const status =
    overrides?.status ??
    generatedInspectionStatuses[index % generatedInspectionStatuses.length];
  const sections = getInspectionTemplate(unit).map((section, sectionIndex) => ({
    id: `${section.id}-mock-${index}`,
    name: section.name,
    items: section.items.map((item, itemIndex) =>
      createInspectionItem(
        item,
        section.name,
        index + sectionIndex,
        itemIndex,
        status,
      ),
    ),
  }));
  const items = sections.flatMap((section) => section.items);
  const completedItemCount =
    status === "Scheduled"
      ? 0
      : items.filter((item) => item.status !== "Not Applicable").length;

  return {
    id: `INS-${String(index + 1).padStart(4, "0")}`,
    location: building.location,
    housingArea: building.housingArea,
    buildingId: building.id,
    buildingName: building.name,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    layoutType: unit.layoutType,
    inspectionType:
      overrides?.inspectionType ??
      generatedInspectionTypes[index % generatedInspectionTypes.length],
    status,
    inspectorName:
      overrides?.inspectorName ??
      mockInspectors[index % mockInspectors.length].name,
    inspectorTeam:
      overrides?.inspectorTeam ??
      mockInspectors[index % mockInspectors.length].role,
    scheduledDate:
      overrides?.scheduledDate ??
      `2026-07-${String(8 + (index % 5)).padStart(2, "0")}`,
    lastUpdated:
      overrides?.lastUpdated ??
      `2026-07-${String(9 + (index % 4)).padStart(2, "0")}`,
    totalItemCount: items.length,
    completedItemCount,
    passCount: items.filter((item) => item.status === "Pass").length,
    needsAttentionCount: items.filter(
      (item) => item.status === "Needs Attention",
    ).length,
    failedItemCount: items.filter((item) => item.status === "Failed").length,
    notApplicableCount: items.filter(
      (item) => item.status === "Not Applicable",
    ).length,
    blockerCount: items.filter((item) => item.moveInBlocker).length,
    sections,
  };
}

const targetInspectionDetails = mockInspectionTargets
  .map((target, index) => {
    const targetUnit = getTargetUnit(target.buildingId, target.unitIdentifier);

    if (!targetUnit) return undefined;

    return createInspectionDetail(targetUnit.building, targetUnit.unit, index, target);
  })
  .filter((inspection): inspection is MockInspectionDetail => inspection !== undefined);

const generatedInspectionDetails = unitBuildings
  .flatMap((building) =>
    getBuildingUnits(building)
      .slice(0, 4)
      .map((unit) => ({ building, unit })),
  )
  .filter(
    ({ unit }) =>
      !targetInspectionDetails.some(
        (inspection) => inspection.unitId === unit.id,
      ),
  )
  .slice(0, 75)
  .map(({ building, unit }, index) =>
    createInspectionDetail(building, unit, targetInspectionDetails.length + index),
  );

export const mockInspectionDetails: MockInspectionDetail[] = [
  ...targetInspectionDetails,
  ...generatedInspectionDetails,
];

export const mockInspectionRecords: MockInspectionRecord[] =
  mockInspectionDetails.map((inspection) => ({
    id: inspection.id,
    location: inspection.location,
    housingArea: inspection.housingArea,
    buildingId: inspection.buildingId,
    buildingName: inspection.buildingName,
    unitId: inspection.unitId,
    unitIdentifier: inspection.unitIdentifier,
    layoutType: inspection.layoutType,
    inspectionType: inspection.inspectionType,
    status: inspection.status,
    inspectorName: inspection.inspectorName,
    inspectorTeam: inspection.inspectorTeam,
    scheduledDate: inspection.scheduledDate,
    lastUpdated: inspection.lastUpdated,
    totalItemCount: inspection.totalItemCount,
    completedItemCount: inspection.completedItemCount,
    passCount: inspection.passCount,
    needsAttentionCount: inspection.needsAttentionCount,
    failedItemCount: inspection.failedItemCount,
    notApplicableCount: inspection.notApplicableCount,
    blockerCount: inspection.blockerCount,
  }));

export const inspectionStatuses: MockInspectionStatus[] = [
  "Scheduled",
  "In Progress",
  "Completed",
  "Reinspection Required",
];

export const inspectionLocations = Array.from(
  new Set(mockInspectionRecords.map((inspection) => inspection.location)),
);

export const inspectionHousingAreas = Array.from(
  new Set(mockInspectionRecords.map((inspection) => inspection.housingArea)),
);

export function getMockInspectionById(inspectionId: string) {
  return mockInspectionDetails.find((inspection) => inspection.id === inspectionId);
}
