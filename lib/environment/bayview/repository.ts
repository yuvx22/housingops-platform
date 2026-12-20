import {
  getInspectionTemplate,
  getInspectionSpaceNames,
} from "@/data/inspections";
import {
  getVerifiedInventoryBuildingsForLocation,
  getVerifiedInventoryLocations,
  getVerifiedInventoryUnitsForBuilding,
} from "@/data/inventory-selection";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import {
  getBuildingReadinessBoard,
  getEnrichedBuildingFloors,
  getEnrichedBuildingUnits,
  getEnrichedUnitBuildingById,
  getEnrichedUnitBuildings,
  getEnrichedUnitOperationalDetail,
  getPortfolioReadinessTotals,
} from "@/lib/queries/units";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";
import type {
  EnvInspectionSelectionTree,
  EnvOrganizationSummary,
  EnvironmentDescriptor,
  OperationalRepository,
} from "@/lib/environment/types";

// Thin adapter over the EXISTING, unmodified Bayview query layer
// (lib/queries/units.ts) -- Sprint 23, Section 2A: "if its current source
// remains data/units.ts, wrap it behind the new repository/provider rather
// than rewriting it immediately." Every method here delegates verbatim;
// Bayview's behavior is byte-for-byte identical to before this sprint.
export function createBayviewRepository(descriptor: EnvironmentDescriptor): OperationalRepository {
  return {
    descriptor,

    getOrganizationSummary(): EnvOrganizationSummary {
      const buildings = getEnrichedUnitBuildings();
      return {
        displayName: descriptor.displayName,
        propertyCount: new Set(buildings.map((b) => b.housingArea)).size,
        buildingCount: buildings.length,
        floorCount: buildings.reduce((total, b) => total + b.floorCount, 0),
        floorPlanCount: new Set(buildings.flatMap((b) => Object.keys(b.floorPlanMix))).size,
        unitCount: buildings.reduce((total, b) => total + b.totalUnits, 0),
        spaceCount: buildings.reduce((total, b) => total + b.standardLabelCount, 0),
      };
    },

    listLocations(): UnitLocation[] {
      return getVerifiedInventoryLocations();
    },

    listEnrichedBuildings(): UnitBuilding[] {
      return getEnrichedUnitBuildings();
    },

    getEnrichedBuildingById(buildingId: string): UnitBuilding | undefined {
      return getEnrichedUnitBuildingById(buildingId);
    },

    listEnrichedUnits(building: UnitBuilding): UnitDetail[] {
      return getEnrichedBuildingUnits(building);
    },

    listEnrichedFloors(building: UnitBuilding, units: UnitDetail[]) {
      return getEnrichedBuildingFloors(building, units);
    },

    getUnitOperationalDetail(building: UnitBuilding, unitId: string) {
      return getEnrichedUnitOperationalDetail(building, unitId);
    },

    getReadinessBoard() {
      return getBuildingReadinessBoard();
    },

    getPortfolioReadinessTotals(board) {
      return getPortfolioReadinessTotals(board);
    },

    // Not on Bayview's actual hot path -- NewInspectionForm still computes
    // this itself client-side via data/inventory-selection.ts (unchanged),
    // since eagerly building a full selection tree for ~1,500 Bayview
    // units on every page request would be wasteful. Implemented here for
    // interface completeness and testability only.
    getInspectionSelectionTree(): EnvInspectionSelectionTree {
      const locations = getVerifiedInventoryLocations();
      const tree: EnvInspectionSelectionTree = { locations: [], buildings: [], units: [], selectionsByUnitId: {} };

      for (const location of locations) {
        tree.locations.push({ id: location, label: location });
        for (const building of getVerifiedInventoryBuildingsForLocation(location)) {
          tree.buildings.push({ id: building.id, label: building.name, locationId: location });
          for (const unit of getVerifiedInventoryUnitsForBuilding(building)) {
            tree.units.push({ id: unit.id, label: unit.identifier, buildingId: building.id });
            tree.selectionsByUnitId[unit.id] = buildBayviewUnitSelection(building, unit);
          }
        }
      }

      return tree;
    },

    getDisplayNameOverlays() {
      return {
        buildingNames: Object.fromEntries(getBuildingDisplayNames()),
        unitNames: Object.fromEntries(getUnitDisplayNames()),
      };
    },
  };
}

function buildBayviewUnitSelection(building: UnitBuilding, unit: UnitDetail) {
  const spaceNames = getInspectionSpaceNames(unit);
  const template = getInspectionTemplate(unit);
  const templateBySpaceName = new Map(template.map((space) => [space.name, space]));

  return {
    unitId: unit.id,
    unitLabel: unit.identifier,
    buildingId: building.id,
    buildingLabel: building.name,
    floorPlanLabel: unit.layoutType,
    spaces: spaceNames.map((name) => ({
      key: name,
      displayLabel: name,
      rawLabel: name,
      aliases: [] as string[],
      checklist: (templateBySpaceName.get(name)?.items ?? []).map((item) => ({
        id: item.id,
        label: item.label,
        guidance: item.guidance,
      })),
    })),
  };
}
