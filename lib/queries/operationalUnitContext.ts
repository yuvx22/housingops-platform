import { eq } from "drizzle-orm";

import {
  getInventorySpaceNames,
  getVerifiedInventoryBuildingById,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import { buildings, floors, locations, unitRooms } from "@/db/schema";
import type { OperationalDb } from "@/lib/environment/operationalDb";
import type { EnvironmentType, OperationalRepository } from "@/lib/environment/types";

export type OperationalUnitContext = {
  building: { id: string; name: string; location: string } | undefined;
  unit: { id: string; identifier: string; floor: string } | undefined;
};

// Resolves building/unit display context directly from the database --
// used only for the Simulation environment. Bayview's equivalent
// getUnitContext helpers (lib/queries/issues.ts, tasks.ts, checkout.ts)
// resolve this from data/units.ts's hardcoded, verified structural
// constant instead, and stay completely untouched: this function exists
// alongside them, not as a replacement. Simulation has no such constant by
// design -- its inventory IS the database (lib/simulation/university.ts's
// deterministic seed), not a parallel TypeScript source of truth, so
// resolving it any other way would mean inventing a second hardcoded
// constant for a database-backed environment, exactly the kind of
// duplication Blocker #1 already showed is a dead end.
export function resolveUnitContextFromDb(
  db: OperationalDb,
  buildingId: string | null | undefined,
  unitRoomId: string | null | undefined,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
): OperationalUnitContext {
  if (!buildingId || !unitRoomId) return { building: undefined, unit: undefined };

  const buildingRow = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
  const unitRow = db.select().from(unitRooms).where(eq(unitRooms.id, unitRoomId)).get();
  if (!buildingRow || !unitRow) return { building: undefined, unit: undefined };

  const locationRow = db.select().from(locations).where(eq(locations.id, buildingRow.locationId)).get();
  const floorRow = db.select().from(floors).where(eq(floors.id, unitRow.floorId)).get();

  return {
    building: {
      id: buildingRow.id,
      name: buildingNames.get(buildingRow.id) ?? buildingRow.displayName,
      location: locationRow?.name ?? "Unknown location",
    },
    unit: {
      id: unitRow.id,
      identifier: unitNames.get(unitRow.id) ?? unitRow.displayName,
      floor: floorRow?.displayName ?? "Unknown floor",
    },
  };
}

export type ResolvedUnitSelection = {
  buildingId: string;
  unitId: string;
  unitIdentifier: string;
  defaultSpaceName: string;
};

// Shared building/unit validation for the checkout/issue/task "create"
// actions. Bayview validates against data/inventory-selection.ts's
// hardcoded, verified inventory, exactly as every one of these actions did
// before Phase 3B -- untouched. Simulation validates against the same
// OperationalRepository the rest of the environment abstraction already
// uses (getEnrichedBuildingById/listEnrichedUnits), which reads the
// Simulation State University's real, database-backed inventory -- never
// Bayview's hardcoded constant, and never a second hardcoded constant
// invented for simulation (the exact mistake Blocker #1 already showed is
// a dead end for inspections).
export function resolveRequiredUnitSelection(
  environmentType: EnvironmentType,
  repository: OperationalRepository,
  inputBuildingId: string,
  inputUnitId: string,
): ResolvedUnitSelection | null {
  if (environmentType === "simulation") {
    const building = repository.getEnrichedBuildingById(inputBuildingId);
    const unit = building ? repository.listEnrichedUnits(building).find((candidate) => candidate.id === inputUnitId) : undefined;
    if (!building || !unit) return null;
    return {
      buildingId: building.id,
      unitId: unit.id,
      unitIdentifier: unit.identifier,
      defaultSpaceName: unit.roomLabels[0] ?? unit.identifier,
    };
  }

  const building = getVerifiedInventoryBuildingById(inputBuildingId);
  const unit = getVerifiedInventoryUnitById(building, inputUnitId);
  if (!building || !unit) return null;
  return {
    buildingId: building.id,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    defaultSpaceName: getInventorySpaceNames(unit)[0],
  };
}

// Same as resolveRequiredUnitSelection, but a missing buildingId/unitId is
// a valid "no unit" choice (undefined) rather than an error -- Tasks may
// be building/unit-less (General Operations), unlike Checkout/Issues.
export function resolveOptionalUnitSelection(
  environmentType: EnvironmentType,
  repository: OperationalRepository,
  inputBuildingId: string,
  inputUnitId: string,
): ResolvedUnitSelection | undefined {
  if (!inputBuildingId && !inputUnitId) return undefined;
  return resolveRequiredUnitSelection(environmentType, repository, inputBuildingId, inputUnitId) ?? undefined;
}
