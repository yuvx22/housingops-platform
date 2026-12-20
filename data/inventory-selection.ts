import {
  getBuildingUnits,
  unitBuildings,
  type UnitBuilding,
  type UnitDetail,
  type UnitLocation,
} from "./units";

export type VerifiedInventorySelection = {
  locations: UnitLocation[];
  buildings: UnitBuilding[];
  units: UnitDetail[];
  selectedBuilding?: UnitBuilding;
  selectedUnit?: UnitDetail;
  spaces: string[];
};

function getBedroomSpaces(unit: UnitDetail) {
  const bedroomLabels = unit.roomLabels.filter((label) =>
    ["A", "B", "C", "D"].includes(label),
  );

  return bedroomLabels.map((label) => `Bedroom ${label}`);
}

export function sortUnitsByIdentifier(
  firstUnit: UnitDetail,
  secondUnit: UnitDetail,
) {
  return firstUnit.identifier.localeCompare(secondUnit.identifier, "en", {
    numeric: true,
  });
}

export function getVerifiedInventoryLocations() {
  return Array.from(
    new Set(unitBuildings.map((building) => building.location)),
  );
}

export function getVerifiedInventoryBuildingsForLocation(
  location: UnitLocation | "",
) {
  if (!location) return [];

  return unitBuildings.filter((building) => building.location === location);
}

export function getVerifiedInventoryBuildingById(buildingId: string) {
  return unitBuildings.find((building) => building.id === buildingId);
}

export function getVerifiedInventoryUnitsForBuilding(
  building: UnitBuilding | undefined,
) {
  if (!building) return [];

  return [...getBuildingUnits(building)].sort(sortUnitsByIdentifier);
}

export function getVerifiedInventoryUnitById(
  building: UnitBuilding | undefined,
  unitId: string,
) {
  if (!building) return undefined;

  return getBuildingUnits(building).find((unit) => unit.id === unitId);
}

export function getInventorySpaceNames(unit: UnitDetail): string[] {
  if (unit.layoutType === "Studio (1A)") {
    return ["Sleeping Space", "Kitchen", "Living Area", "Bathroom 1"];
  }

  if (unit.layoutType === "1X1 S" || unit.layoutType === "2X1") {
    return ["Living Room", "Kitchen", ...getBedroomSpaces(unit), "Bathroom 1"];
  }

  if (unit.layoutType === "2X2") {
    return [
      "Living Room",
      "Kitchen",
      ...getBedroomSpaces(unit),
      "Bathroom 1",
      "Bathroom 2",
    ];
  }

  if (unit.layoutType === "4X2") {
    return [
      "Living Room",
      "Kitchen",
      ...getBedroomSpaces(unit),
      "Bathroom 1",
      "Bathroom 2",
    ];
  }

  if (unit.layoutType === "4X4") {
    return [
      "Living Room",
      "Kitchen",
      ...getBedroomSpaces(unit),
      "Bathroom A",
      "Bathroom B",
      "Bathroom C",
      "Bathroom D",
    ];
  }

  if (unit.layoutType === "Townhome") {
    return [
      "First-floor kitchen",
      "First-floor living room",
      "First-floor bathroom",
      ...getBedroomSpaces(unit),
      "Second-floor bathrooms",
      "Third-floor bathrooms",
    ];
  }

  if (unit.layoutType === "Private Bathroom") {
    return ["Room", "Private Bathroom"];
  }

  if (unit.layoutType === "Traditional Residence Hall") {
    return ["Room", "Community Bathroom"];
  }

  if (
    unit.layoutType === "Shared Bathroom" ||
    unit.layoutType === "Suite / Shared Bathroom"
  ) {
    return ["Room", "Shared Bathroom"];
  }

  if (unit.layoutType === "Suite") {
    return ["Room", "Suite Bathroom"];
  }

  return ["Room"];
}

// Inspection items/issues persist the verified inventory's raw space label
// (a bare bedroom letter like "A", or "Room") as spaceName, while this
// module's own getInventorySpaceNames returns the fuller display name used
// throughout the UI ("Bedroom A"). lib/actions/issues.ts's bedroomMatch
// regex already assumes this same convention in reverse when resolving a
// submitted space back to a real space row. This normalizes a raw space
// label against a unit's actual space options so callers (e.g. the
// inspection finding -> issue handoff) can display/prefill it correctly.
export function resolveSpaceDisplayName(rawSpace: string, spaceNames: string[]): string {
  if (spaceNames.includes(rawSpace)) return rawSpace;

  const bedroomLabel = `Bedroom ${rawSpace}`;
  if (spaceNames.includes(bedroomLabel)) return bedroomLabel;

  return rawSpace;
}

// Building/unit display names are the one structural field that's actually
// admin-editable post-seed (lib/actions/inventory-admin.ts). This module has
// no DB access — it's imported by client "New" forms for instant, live
// cascading dropdowns — so an admin rename can only reach it if the caller
// (a server page) fetches the live names and passes them down. See
// lib/queries/inventory-names.ts for the DB-backed source of these maps.
function withLiveBuildingName(
  building: UnitBuilding,
  buildingNames?: Record<string, string>,
): UnitBuilding {
  const liveName = buildingNames?.[building.id];
  return liveName ? { ...building, name: liveName } : building;
}

function withLiveUnitName(
  unit: UnitDetail,
  unitNames?: Record<string, string>,
): UnitDetail {
  const liveName = unitNames?.[unit.id];
  return liveName ? { ...unit, identifier: liveName } : unit;
}

export function getVerifiedInventorySelection({
  location,
  buildingId,
  unitId,
  buildingNames,
  unitNames,
}: {
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  buildingNames?: Record<string, string>;
  unitNames?: Record<string, string>;
}): VerifiedInventorySelection {
  const locations = getVerifiedInventoryLocations();
  const buildings = getVerifiedInventoryBuildingsForLocation(location).map((building) =>
    withLiveBuildingName(building, buildingNames),
  );
  const rawSelectedBuilding = getVerifiedInventoryBuildingById(buildingId);
  const selectedBuilding = rawSelectedBuilding
    ? withLiveBuildingName(rawSelectedBuilding, buildingNames)
    : undefined;
  const units = getVerifiedInventoryUnitsForBuilding(rawSelectedBuilding).map((unit) =>
    withLiveUnitName(unit, unitNames),
  );
  const rawSelectedUnit = getVerifiedInventoryUnitById(rawSelectedBuilding, unitId);
  const selectedUnit = rawSelectedUnit ? withLiveUnitName(rawSelectedUnit, unitNames) : undefined;

  return {
    locations,
    buildings,
    units,
    selectedBuilding,
    selectedUnit,
    spaces: selectedUnit ? getInventorySpaceNames(selectedUnit) : [],
  };
}
