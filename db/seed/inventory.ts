import { eq } from "drizzle-orm";

import { getRealInventoryAudit, realInventoryTemplate } from "@/core/inventory/import/real-inventory-template";
import { db } from "@/db";
import {
  buildings,
  checkoutRecords,
  floors,
  housingAreas,
  importBatches,
  inspectionItems,
  inspections,
  issues,
  locations,
  organizations,
  ROOT_ORGANIZATION_ID,
  spaces,
  tasks,
  unitRooms,
  workOrders,
} from "@/db/schema";

// Sprint 25: single source of truth is db/schema.ts -- re-exported here so
// existing seed-script imports (e.g. ./inventory's own former definition,
// db/seed/users.ts) don't all need to be rewritten to import from schema
// directly.
export { ROOT_ORGANIZATION_ID };

export function seedInventory() {
  const audit = getRealInventoryAudit();
  const comparisonNotesByBuildingId = new Map(
    audit.buildings.map((building) => [building.buildingId, building.comparisonNotes]),
  );

  const locationRows = new Map<
    string,
    { id: string; name: string; organizationId: string }
  >();
  const housingAreaRows = new Map<
    string,
    { id: string; name: string; locationId: string }
  >();
  const buildingRows: (typeof buildings.$inferInsert)[] = [];
  const floorRows: (typeof floors.$inferInsert)[] = [];
  const unitRoomRows: (typeof unitRooms.$inferInsert)[] = [];
  const spaceRows: (typeof spaces.$inferInsert)[] = [];

  for (const building of realInventoryTemplate) {
    const locationId = `location-${slug(building.location)}`;
    if (!locationRows.has(locationId)) {
      locationRows.set(locationId, {
        id: locationId,
        name: building.location,
        organizationId: ROOT_ORGANIZATION_ID,
      });
    }

    const housingAreaId = `housing-area-${slug(building.housingArea)}`;
    if (!housingAreaRows.has(housingAreaId)) {
      housingAreaRows.set(housingAreaId, {
        id: housingAreaId,
        name: building.housingArea,
        locationId,
      });
    }

    const comparisonNotes = comparisonNotesByBuildingId.get(building.id) ?? [];
    const combinedNotes = [building.notes, ...comparisonNotes]
      .filter(Boolean)
      .join(" ");

    buildingRows.push({
      id: building.id,
      organizationId: ROOT_ORGANIZATION_ID,
      locationId,
      housingAreaId,
      displayName: building.displayName,
      buildingType: building.buildingType,
      notes: combinedNotes,
      sourceConfidence: building.sourceConfidence,
    });

    for (const floor of building.floors) {
      floorRows.push({
        id: floor.id,
        buildingId: building.id,
        displayName: floor.displayName,
        level: floor.level,
        notes: floor.notes,
        sourceConfidence: floor.sourceConfidence,
      });

      for (const commonSpace of floor.commonSpaces ?? []) {
        spaceRows.push({
          id: commonSpace.id,
          floorId: floor.id,
          unitRoomId: null,
          kind: "common",
          label: commonSpace.displayName,
          sourceLabels: null,
          inspectable: commonSpace.inspectable,
          notes: commonSpace.notes,
          sourceConfidence: commonSpace.sourceConfidence,
        });
      }

      for (const unit of floor.units) {
        unitRoomRows.push({
          id: unit.id,
          floorId: floor.id,
          buildingId: building.id,
          displayName: unit.displayName,
          floorPlanCode: unit.floorPlanCode,
          unitType: unit.unitType,
          sharedBathGroupId: unit.sharedBathGroupId,
          notes: unit.notes,
          sourceConfidence: unit.sourceConfidence,
        });

        for (const room of unit.rooms) {
          spaceRows.push({
            // room.id (e.g. "room-a") is only unique within a single unit's
            // rooms array in the source template — namespace by unit.id so
            // it's globally unique in this flattened table.
            id: `${unit.id}-${room.id}`,
            floorId: floor.id,
            unitRoomId: unit.id,
            kind: "room",
            label: room.label,
            sourceLabels: room.sourceLabels
              ? JSON.stringify(room.sourceLabels)
              : null,
            inspectable: true,
            notes: room.notes,
            sourceConfidence: unit.sourceConfidence,
          });
        }
      }
    }
  }

  db.transaction((tx) => {
    // Operational tables (re-populated by seedOperations/seedCheckout right
    // after this function returns) reference buildings/unit_rooms/spaces by
    // foreign key, so they must be cleared before the structural rows below
    // — otherwise a re-seed on an already-populated database fails with a
    // foreign key constraint error instead of being idempotent.
    tx.delete(workOrders).run();
    tx.delete(checkoutRecords).run();
    tx.delete(tasks).run();
    tx.delete(issues).run();
    tx.delete(inspectionItems).run();
    tx.delete(inspections).run();

    tx.delete(spaces).run();
    tx.delete(unitRooms).run();
    tx.delete(floors).run();
    tx.delete(buildings).run();
    tx.delete(housingAreas).run();
    tx.delete(locations).run();
    tx.delete(importBatches)
      .where(eq(importBatches.source, "real-inventory-template"))
      .run();

    tx.insert(organizations)
      .values({
        id: ROOT_ORGANIZATION_ID,
        name: "Bayview Housing",
        code: "BAYVIEW",
      })
      .onConflictDoNothing()
      .run();

    tx.insert(locations).values([...locationRows.values()]).run();
    tx.insert(housingAreas).values([...housingAreaRows.values()]).run();
    tx.insert(buildings).values(buildingRows).run();
    tx.insert(floors).values(floorRows).run();
    tx.insert(unitRooms).values(unitRoomRows).run();
    tx.insert(spaces).values(spaceRows).run();

    tx.insert(importBatches)
      .values({
        id: `import-real-inventory-template-${Date.now()}`,
        source: "real-inventory-template",
        status: "completed",
        recordCount: buildingRows.length,
        notes: `Seeded ${buildingRows.length} buildings, ${floorRows.length} floors, ${unitRoomRows.length} unit/rooms, ${spaceRows.length} spaces from core/inventory/import/real-inventory-template.ts. Accepted-mismatch notes for Building 7 and Fairview are preserved on their building rows.`,
      })
      .run();
  });

  return {
    buildingCount: buildingRows.length,
    floorCount: floorRows.length,
    unitRoomCount: unitRoomRows.length,
    spaceCount: spaceRows.length,
  };
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
