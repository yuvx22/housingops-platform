import { eq } from "drizzle-orm";

import * as schema from "@/db/schema";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { getBuildingReadinessSummary, getBuildingRiskScore } from "@/data/units";
import type { DemoDb } from "@/lib/blueprint/demoDb";
import {
  buildEnrichedFloors,
  buildUnitBuilding,
  buildUnitDetail,
  buildUnitOperationalDetail,
  loadDemoBuildingRows,
  loadDemoFloorPlans,
  loadTerminologyMap,
  parseAliases,
} from "@/lib/environment/demo/mapping";
import { withSimulationDb } from "@/lib/environment/simulationConnection";
import type {
  EnvInspectionSelectionTree,
  EnvOrganizationSummary,
  EnvironmentDescriptor,
  OperationalRepository,
} from "@/lib/environment/types";
import type { BuildingReadinessBoardEntry, PortfolioReadinessTotals } from "@/lib/queries/units";
import { SIMULATION_ORGANIZATION_ID } from "@/lib/simulation/university";

// Reads the deterministic Simulation State University out of the isolated
// simulation database through the SAME canonical shapes
// lib/environment/bayview/repository.ts and lib/environment/demo/repository.ts
// expose. This module deliberately reuses lib/environment/demo/mapping.ts's
// query helpers directly rather than duplicating ~250 lines of structural-
// mapping logic: every helper there is already generically typed over a
// plain drizzle connection (`DemoDb`), and lib/simulation/db.ts's
// `SimulationDb` is structurally identical (same schema, same
// better-sqlite3 driver) -- so passing a simulation connection into a
// function typed for `DemoDb` is safe and correct, not a hack. Simulation
// and the Blueprint demo remain organizationally and operationally
// independent (physically separate database files, separate registries,
// separate capabilities) -- only this mapping CODE is shared, per
// docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md's "adapt the mechanics,
// keep the runtime environment separate" recommendation.

const organizationId = SIMULATION_ORGANIZATION_ID;

function terminologyLabel(terminology: Map<string, string>, standardTerm: string, originalLabel: string): string {
  const replacement = terminology.get(standardTerm.toLowerCase());
  if (!replacement) return originalLabel;

  const pattern = new RegExp(standardTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (!pattern.test(originalLabel)) return originalLabel;
  return originalLabel.replace(pattern, replacement);
}

function buildBuildingsForOrg(db: DemoDb, organizationDisplayName: string): UnitBuilding[] {
  const buildingRows = loadDemoBuildingRows(db, organizationId);
  const floorPlansByKey = loadDemoFloorPlans(db, organizationId);

  return buildingRows.map((row) => {
    const units = db.select().from(schema.unitRooms).where(eq(schema.unitRooms.buildingId, row.id)).all();
    const floors = db.select().from(schema.floors).where(eq(schema.floors.buildingId, row.id)).all();

    const floorPlanMix: Partial<Record<string, number>> = {};
    let standardLabelCount = 0;
    for (const unit of units) {
      const floorPlan = floorPlansByKey.get(unit.floorPlanCode);
      const label = floorPlan?.displayName ?? unit.floorPlanCode;
      floorPlanMix[label] = (floorPlanMix[label] ?? 0) + 1;
      const bedroomSpaces = (floorPlan?.spaceTemplates ?? []).filter((t) => t.category.toLowerCase().includes("bed"));
      standardLabelCount += bedroomSpaces.length || 1;
    }

    let readyUnits = 0;
    let needsWorkUnits = 0;
    let notInspectedUnits = 0;
    for (const unit of units) {
      const inspections = db.select().from(schema.inspections).where(eq(schema.inspections.unitRoomId, unit.id)).all();
      if (inspections.length === 0) {
        notInspectedUnits += 1;
      } else {
        const openIssues = db.select().from(schema.issues).where(eq(schema.issues.unitRoomId, unit.id)).all();
        if (openIssues.length > 0) needsWorkUnits += 1;
        else readyUnits += 1;
      }
    }

    return buildUnitBuilding(
      row,
      organizationDisplayName,
      units.length,
      standardLabelCount,
      floors.length,
      floorPlanMix,
      readyUnits,
      needsWorkUnits,
      notInspectedUnits,
    );
  });
}

function buildUnitsForBuilding(db: DemoDb, building: UnitBuilding): UnitDetail[] {
  const floorPlansByKey = loadDemoFloorPlans(db, organizationId);
  const terminology = loadTerminologyMap(db, organizationId);
  const floorById = new Map(db.select().from(schema.floors).where(eq(schema.floors.buildingId, building.id)).all().map((f) => [f.id, f]));
  const unitRows = db.select().from(schema.unitRooms).where(eq(schema.unitRooms.buildingId, building.id)).all();

  return unitRows.map((unit) => {
    const floor = floorById.get(unit.floorId);
    const floorPlan = floorPlansByKey.get(unit.floorPlanCode);
    const roomLabels = (floorPlan?.spaceTemplates ?? [])
      .filter((t) => t.category.toLowerCase().includes("bed"))
      .map((t) => terminologyLabel(terminology, t.category, t.displayLabel));

    return buildUnitDetail(
      db,
      unit,
      building.id,
      floor?.displayName ?? "Floor 1",
      floorPlan?.displayName ?? unit.floorPlanCode,
      roomLabels,
    );
  });
}

export function createSimulationRepository(descriptor: EnvironmentDescriptor): OperationalRepository {
  return {
    descriptor,

    getOrganizationSummary(): EnvOrganizationSummary {
      return (
        withSimulationDb((db) => {
          const properties = db.select().from(schema.housingAreas).all();
          const buildings = db.select().from(schema.buildings).where(eq(schema.buildings.organizationId, organizationId)).all();
          const floors = db.select().from(schema.floors).all().filter((f) => buildings.some((b) => b.id === f.buildingId));
          const floorPlans = db.select().from(schema.floorPlans).where(eq(schema.floorPlans.organizationId, organizationId)).all();
          const units = db.select().from(schema.unitRooms).all().filter((u) => buildings.some((b) => b.id === u.buildingId));
          const spaces = db.select().from(schema.spaces).all().filter((s) => units.some((u) => u.id === s.unitRoomId));

          return {
            displayName: descriptor.displayName,
            propertyCount: properties.length,
            buildingCount: buildings.length,
            floorCount: floors.length,
            floorPlanCount: floorPlans.length,
            unitCount: units.length,
            spaceCount: spaces.length,
          } satisfies EnvOrganizationSummary;
        }) ?? {
          displayName: descriptor.displayName,
          propertyCount: 0,
          buildingCount: 0,
          floorCount: 0,
          floorPlanCount: 0,
          unitCount: 0,
          spaceCount: 0,
        }
      );
    },

    listLocations(): UnitLocation[] {
      return withSimulationDb((db) => db.select().from(schema.locations).all().map((l) => l.name)) ?? [];
    },

    listEnrichedBuildings(): UnitBuilding[] {
      return withSimulationDb((db) => buildBuildingsForOrg(db, descriptor.displayName)) ?? [];
    },

    getEnrichedBuildingById(buildingId: string): UnitBuilding | undefined {
      return withSimulationDb((db) => buildBuildingsForOrg(db, descriptor.displayName).find((b) => b.id === buildingId)) ?? undefined;
    },

    listEnrichedUnits(building: UnitBuilding): UnitDetail[] {
      return withSimulationDb((db) => buildUnitsForBuilding(db, building)) ?? [];
    },

    listEnrichedFloors(building: UnitBuilding, units: UnitDetail[]) {
      return (
        withSimulationDb((db) => {
          const floorRows = db.select().from(schema.floors).where(eq(schema.floors.buildingId, building.id)).all();
          return buildEnrichedFloors(db, building, units, floorRows);
        }) ?? []
      );
    },

    getUnitOperationalDetail(building: UnitBuilding, unitId: string) {
      return (
        withSimulationDb((db) => {
          const units = buildUnitsForBuilding(db, building);
          const unit = units.find((candidate) => candidate.id === unitId);
          if (!unit) return null;

          const terminology = loadTerminologyMap(db, organizationId);
          const floorPlansByKey = loadDemoFloorPlans(db, organizationId);
          const unitRow = db.select().from(schema.unitRooms).where(eq(schema.unitRooms.id, unitId)).all()[0];
          const floorPlan = unitRow ? floorPlansByKey.get(unitRow.floorPlanCode) : undefined;
          const displayLabelByRawLabel = new Map(
            (floorPlan?.spaceTemplates ?? []).map((template) => [
              template.displayLabel,
              terminologyLabel(terminology, template.category, template.displayLabel),
            ]),
          );

          return buildUnitOperationalDetail(db, unit, displayLabelByRawLabel);
        }) ?? null
      );
    },

    getReadinessBoard(): BuildingReadinessBoardEntry[] {
      return (
        withSimulationDb((db) => {
          const buildings = buildBuildingsForOrg(db, descriptor.displayName);
          return buildings.map((building) => {
            const units = buildUnitsForBuilding(db, building);
            const summary = getBuildingReadinessSummary(units);
            const readyOrProvisional = summary.statusCounts.Ready + summary.statusCounts["Provisionally Ready"];
            return {
              building,
              summary,
              riskScore: getBuildingRiskScore(summary),
              readinessPercent: summary.totalUnits === 0 ? 0 : Math.round((readyOrProvisional / summary.totalUnits) * 100),
            } satisfies BuildingReadinessBoardEntry;
          });
        }) ?? []
      );
    },

    getPortfolioReadinessTotals(board: BuildingReadinessBoardEntry[]): PortfolioReadinessTotals {
      return board.reduce<PortfolioReadinessTotals>(
        (totals, entry) => {
          totals.totalUnits += entry.summary.totalUnits;
          totals.readyUnits += entry.summary.statusCounts.Ready + entry.summary.statusCounts["Provisionally Ready"];
          totals.blockerCount += entry.summary.blockerCount;
          totals.openIssueCount += entry.summary.openIssueCount;
          totals.notInspectedUnits += entry.summary.statusCounts["Not Inspected"];
          return totals;
        },
        { totalBuildings: board.length, totalUnits: 0, readyUnits: 0, blockerCount: 0, openIssueCount: 0, notInspectedUnits: 0 },
      );
    },

    getInspectionSelectionTree(): EnvInspectionSelectionTree {
      return (
        withSimulationDb((db) => {
          const tree: EnvInspectionSelectionTree = { locations: [], buildings: [], units: [], selectionsByUnitId: {} };
          const terminology = loadTerminologyMap(db, organizationId);
          const floorPlansByKey = loadDemoFloorPlans(db, organizationId);
          const inspectionConfigItems = db
            .select()
            .from(schema.inspectionConfigItems)
            .where(eq(schema.inspectionConfigItems.organizationId, organizationId))
            .all()
            .sort((a, b) => a.order - b.order);

          const buildings = buildBuildingsForOrg(db, descriptor.displayName);
          const seenLocations = new Set<string>();

          for (const building of buildings) {
            if (!seenLocations.has(building.location)) {
              seenLocations.add(building.location);
              tree.locations.push({ id: building.location, label: building.location });
            }
            tree.buildings.push({ id: building.id, label: building.name, locationId: building.location });

            const units = buildUnitsForBuilding(db, building);
            for (const unit of units) {
              tree.units.push({ id: unit.id, label: unit.identifier, buildingId: building.id });

              const unitRow = db.select().from(schema.unitRooms).where(eq(schema.unitRooms.id, unit.id)).all()[0];
              const floorPlan = unitRow ? floorPlansByKey.get(unitRow.floorPlanCode) : undefined;

              const spaces = (floorPlan?.spaceTemplates ?? []).map((template) => {
                const displayLabel = terminologyLabel(terminology, template.category, template.displayLabel);
                const categoryItems = inspectionConfigItems.filter(
                  (item) => item.scopeType === "category" && item.scopeKey.toLowerCase() === template.category.toLowerCase(),
                );
                const spaceItems = inspectionConfigItems.filter(
                  (item) => item.scopeType === "space" && item.scopeKey === template.key,
                );
                const checklist = [...categoryItems, ...spaceItems].map((item) => ({
                  id: `${template.key}-${item.id}`,
                  label: item.label,
                  guidance: item.notes ?? `Check ${item.label.toLowerCase()}.`,
                }));

                return {
                  key: template.key,
                  displayLabel,
                  rawLabel: template.displayLabel,
                  aliases: parseAliases(template.aliases),
                  checklist,
                };
              });

              tree.selectionsByUnitId[unit.id] = {
                unitId: unit.id,
                unitLabel: unit.identifier,
                buildingId: building.id,
                buildingLabel: building.name,
                floorPlanLabel: floorPlan?.displayName ?? unit.layoutType,
                spaces,
              };
            }
          }

          return tree;
        }) ?? { locations: [], buildings: [], units: [], selectionsByUnitId: {} }
      );
    },

    // The simulation environment has no separate live-rename overlay
    // concept, same reasoning as the Blueprint demo environment.
    getDisplayNameOverlays() {
      return { buildingNames: {}, unitNames: {} };
    },
  };
}
