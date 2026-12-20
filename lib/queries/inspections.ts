import { eq } from "drizzle-orm";

import { getInspectionTemplate } from "@/data/inspections";
import { getInventorySpaceNames, resolveSpaceDisplayName } from "@/data/inventory-selection";
import {
  getBuildingUnits as getStructuralBuildingUnits,
  unitBuildings as structuralUnitBuildings,
} from "@/data/units";
import { db } from "@/db";
import { inspectionItems, inspections, roles, users } from "@/db/schema";
import { getAttachmentsForEntity } from "@/lib/queries/attachments";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";

// Reads real Inspection/InspectionItem rows and shapes them into the exact
// MockInspectionRecord/MockInspectionDetail types data/inspections.ts already
// defines, so InspectionsWorkspace and the inspection detail page render
// unchanged.

function getUnitContext(
  buildingId: string,
  unitRoomId: string,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
) {
  const structuralBuilding = structuralUnitBuildings.find((candidate) => candidate.id === buildingId);
  const structuralUnit = structuralBuilding
    ? getStructuralBuildingUnits(structuralBuilding).find((candidate) => candidate.id === unitRoomId)
    : undefined;

  const building = structuralBuilding
    ? { ...structuralBuilding, name: buildingNames.get(structuralBuilding.id) ?? structuralBuilding.name }
    : undefined;
  const unit = structuralUnit
    ? { ...structuralUnit, identifier: unitNames.get(structuralUnit.id) ?? structuralUnit.identifier }
    : undefined;

  return { building, unit };
}

function getInspectorLabel(inspectorUserId: string | null) {
  if (!inspectorUserId) {
    return { name: "Unassigned", team: "Unassigned" };
  }

  const inspector = db
    .select({ name: users.name, roleLabel: roles.label })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, inspectorUserId))
    .get();

  return inspector
    ? { name: inspector.name, team: inspector.roleLabel }
    : { name: "Unassigned", team: "Unassigned" };
}

export function getInspectionRecords() {
  const rows = db.select().from(inspections).orderBy(inspections.scheduledDate).all();
  const allItems = db.select().from(inspectionItems).all();
  const itemsByInspection = new Map<string, typeof allItems>();
  for (const item of allItems) {
    const list = itemsByInspection.get(item.inspectionId) ?? [];
    list.push(item);
    itemsByInspection.set(item.inspectionId, list);
  }
  const buildingNames = getBuildingDisplayNames();
  const unitNames = getUnitDisplayNames();

  return rows
    .map((inspection) => {
      const { building, unit } = getUnitContext(
        inspection.buildingId,
        inspection.unitRoomId,
        buildingNames,
        unitNames,
      );
      if (!building || !unit) return null;

      const items = itemsByInspection.get(inspection.id) ?? [];
      const { name: inspectorName, team: inspectorTeam } = getInspectorLabel(
        inspection.inspectorUserId,
      );
      const totalItemCount = getInspectionTemplate(unit).reduce(
        (total, space) => total + space.items.length,
        0,
      );

      return {
        id: inspection.id,
        location: building.location,
        housingArea: building.housingArea,
        buildingId: building.id,
        buildingName: building.name,
        unitId: unit.id,
        unitIdentifier: unit.identifier,
        layoutType: unit.layoutType,
        inspectionType: inspection.inspectionType,
        status: inspection.status,
        inspectorName,
        inspectorTeam,
        scheduledDate: inspection.scheduledDate,
        lastUpdated: inspection.updatedAt,
        totalItemCount,
        completedItemCount: items.length,
        passCount: items.filter((item) => item.status === "Pass").length,
        needsAttentionCount: items.filter((item) => item.status === "Needs Attention").length,
        failedItemCount: items.filter((item) => item.status === "Failed").length,
        notApplicableCount: items.filter((item) => item.status === "Not Applicable").length,
        blockerCount: items.filter((item) => item.moveInBlocker).length,
      };
    })
    .filter((record) => record !== null);
}

// Resolves a single inspection item (finding) plus its parent inspection's
// unit context, so callers (e.g. the "Log issue" handoff) can hydrate a form
// from a stable sourceInspectionItemId instead of re-deriving fields from a
// lossy query string. Works identically for AI-drafted and manually entered
// items — they share the same inspectionItems row shape.
export function getInspectionItemContext(inspectionItemId: string) {
  const item = db
    .select()
    .from(inspectionItems)
    .where(eq(inspectionItems.id, inspectionItemId))
    .get();
  if (!item) return undefined;

  const inspection = db
    .select()
    .from(inspections)
    .where(eq(inspections.id, item.inspectionId))
    .get();
  if (!inspection) return undefined;

  const { building, unit } = getUnitContext(
    inspection.buildingId,
    inspection.unitRoomId,
    getBuildingDisplayNames(),
    getUnitDisplayNames(),
  );
  if (!building || !unit) return undefined;

  const spaceNames = getInventorySpaceNames(unit);
  const displaySpaceName = resolveSpaceDisplayName(item.spaceName, spaceNames);

  return {
    item: {
      id: item.id,
      spaceName: displaySpaceName,
      label: item.label,
      status: item.status,
      issueCategory: item.issueCategory ?? ("" as const),
      priority: item.priority,
      moveInBlocker: item.moveInBlocker,
      notes: item.notes ?? "",
    },
    inspection: {
      id: inspection.id,
      inspectionType: inspection.inspectionType,
      scheduledDate: inspection.scheduledDate,
      buildingId: building.id,
      unitId: unit.id,
      unitIdentifier: unit.identifier,
    },
  };
}

export function getInspectionLocations() {
  return Array.from(new Set(structuralUnitBuildings.map((building) => building.location)));
}

export function getInspectionHousingAreas() {
  return Array.from(new Set(structuralUnitBuildings.map((building) => building.housingArea)));
}

export function getInspectionDetailById(inspectionId: string) {
  const inspection = db.select().from(inspections).where(eq(inspections.id, inspectionId)).get();
  if (!inspection) return undefined;

  const { building, unit } = getUnitContext(
    inspection.buildingId,
    inspection.unitRoomId,
    getBuildingDisplayNames(),
    getUnitDisplayNames(),
  );
  if (!building || !unit) return undefined;

  const items = db
    .select()
    .from(inspectionItems)
    .where(eq(inspectionItems.inspectionId, inspectionId))
    .all();
  const { name: inspectorName, team: inspectorTeam } = getInspectorLabel(
    inspection.inspectorUserId,
  );
  const totalItemCount = getInspectionTemplate(unit).reduce(
    (total, space) => total + space.items.length,
    0,
  );
  const spaceNames = getInventorySpaceNames(unit);

  const sectionOrder: string[] = [];
  const itemsBySpace = new Map<string, typeof items>();
  for (const item of items) {
    if (!itemsBySpace.has(item.spaceName)) {
      sectionOrder.push(item.spaceName);
      itemsBySpace.set(item.spaceName, []);
    }
    itemsBySpace.get(item.spaceName)!.push(item);
  }

  const sections = sectionOrder.map((spaceName) => ({
    id: spaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: resolveSpaceDisplayName(spaceName, spaceNames),
    items: (itemsBySpace.get(spaceName) ?? []).map((item) => ({
      id: item.id,
      spaceName: resolveSpaceDisplayName(item.spaceName, spaceNames),
      label: item.label,
      status: item.status,
      issueCategory: item.issueCategory ?? ("" as const),
      priority: item.priority,
      moveInBlocker: item.moveInBlocker,
      notes: item.notes ?? "",
      evidence: getAttachmentsForEntity("inspection_item", item.id).map((attachment) => ({
        id: attachment.id,
        label: attachment.fileName,
        url: attachment.url,
        mimeType: attachment.mimeType,
      })),
    })),
  }));

  return {
    id: inspection.id,
    location: building.location,
    housingArea: building.housingArea,
    buildingId: building.id,
    buildingName: building.name,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    layoutType: unit.layoutType,
    inspectionType: inspection.inspectionType,
    status: inspection.status,
    inspectorName,
    inspectorTeam,
    scheduledDate: inspection.scheduledDate,
    lastUpdated: inspection.updatedAt,
    totalItemCount,
    completedItemCount: items.length,
    passCount: items.filter((item) => item.status === "Pass").length,
    needsAttentionCount: items.filter((item) => item.status === "Needs Attention").length,
    failedItemCount: items.filter((item) => item.status === "Failed").length,
    notApplicableCount: items.filter((item) => item.status === "Not Applicable").length,
    blockerCount: items.filter((item) => item.moveInBlocker).length,
    sections,
  };
}
