import { eq } from "drizzle-orm";

import * as schema from "@/db/schema";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { getBuildingReadinessSummary, getBuildingRiskScore } from "@/data/units";
import type { DemoDb } from "@/lib/blueprint/demoDb";
import { withDemoDb } from "@/lib/environment/demoConnection";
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
import type {
  EnvInspectionSelectionTree,
  EnvOrganizationSummary,
  EnvironmentDescriptor,
  OperationalRepository,
} from "@/lib/environment/types";
import type { BuildingReadinessBoardEntry, PortfolioReadinessTotals } from "@/lib/queries/units";

// Reads the Blueprint-compiled synthetic university out of the isolated
// demo database (Sprint 22) through the SAME canonical shapes
// lib/environment/bayview/repository.ts exposes, so every operational
// page can be environment-agnostic (Sprint 23, Section 2B). Every method
// opens and closes its own short-lived connection via withDemoDb -- see
// that module for why a long-lived cached connection would break Reset ->
// Generate discovery (Section 15).

// A Terminology row renames a STANDARD TERM (e.g. "bedroom" -> "Bed
// Space"), not a specific space's whole display label -- "Bedroom A" must
// become "Bed Space A", not the generic "Bed Space" for every bedroom.
// Substituting the matched term's own text within the original label (case
// insensitively) preserves the "A"/"B" suffix and anything else in the
// label untouched. Falls back to the original label unchanged if the
// standard term's own text isn't literally present in it (safer than
// guessing at a rename).
function terminologyLabel(terminology: Map<string, string>, standardTerm: string, originalLabel: string): string {
  const replacement = terminology.get(standardTerm.toLowerCase());
  if (!replacement) return originalLabel;

  const pattern = new RegExp(standardTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (!pattern.test(originalLabel)) return originalLabel;
  return originalLabel.replace(pattern, replacement);
}

function buildBuildingsForOrg(db: DemoDb, organizationId: string, organizationName: string): UnitBuilding[] {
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
      organizationName,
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

function buildUnitsForBuilding(db: DemoDb, building: UnitBuilding, organizationId: string): UnitDetail[] {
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

export function createDemoRepository(descriptor: EnvironmentDescriptor): OperationalRepository {
  const organizationId = `org-${descriptor.organizationKey}`;

  return {
    descriptor,

    getOrganizationSummary(): EnvOrganizationSummary {
      return (
        withDemoDb((db) => {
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
      return withDemoDb((db) => db.select().from(schema.locations).all().map((l) => l.name)) ?? [];
    },

    listEnrichedBuildings(): UnitBuilding[] {
      return withDemoDb((db) => buildBuildingsForOrg(db, organizationId, descriptor.displayName)) ?? [];
    },

    getEnrichedBuildingById(buildingId: string): UnitBuilding | undefined {
      return withDemoDb((db) => buildBuildingsForOrg(db, organizationId, descriptor.displayName).find((b) => b.id === buildingId)) ?? undefined;
    },

    listEnrichedUnits(building: UnitBuilding): UnitDetail[] {
      return withDemoDb((db) => buildUnitsForBuilding(db, building, organizationId)) ?? [];
    },

    listEnrichedFloors(building: UnitBuilding, units: UnitDetail[]) {
      return (
        withDemoDb((db) => {
          const floorRows = db.select().from(schema.floors).where(eq(schema.floors.buildingId, building.id)).all();
          return buildEnrichedFloors(db, building, units, floorRows);
        }) ?? []
      );
    },

    getUnitOperationalDetail(building: UnitBuilding, unitId: string) {
      return (
        withDemoDb((db) => {
          const units = buildUnitsForBuilding(db, building, organizationId);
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
        withDemoDb((db) => {
          const buildings = buildBuildingsForOrg(db, organizationId, descriptor.displayName);
          return buildings.map((building) => {
            const units = buildUnitsForBuilding(db, building, organizationId);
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
        withDemoDb((db) => {
          const tree: EnvInspectionSelectionTree = { locations: [], buildings: [], units: [], selectionsByUnitId: {} };
          const terminology = loadTerminologyMap(db, organizationId);
          const floorPlansByKey = loadDemoFloorPlans(db, organizationId);
          const inspectionConfigItems = db
            .select()
            .from(schema.inspectionConfigItems)
            .where(eq(schema.inspectionConfigItems.organizationId, organizationId))
            .all()
            .sort((a, b) => a.order - b.order);

          const buildings = buildBuildingsForOrg(db, organizationId, descriptor.displayName);
          const seenLocations = new Set<string>();

          for (const building of buildings) {
            if (!seenLocations.has(building.location)) {
              seenLocations.add(building.location);
              tree.locations.push({ id: building.location, label: building.location });
            }
            tree.buildings.push({ id: building.id, label: building.name, locationId: building.location });

            const units = buildUnitsForBuilding(db, building, organizationId);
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

    // A Blueprint demo environment has no separate live-rename overlay
    // concept -- every method above already reads current display names
    // directly out of demo.db on every call. Returning empty maps here
    // (rather than, say, delegating to Bayview's overlay queries) is what
    // guarantees zero Bayview database reads from this repository, ever
    // (Sprint 23 isolation closeout, Section 1).
    getDisplayNameOverlays() {
      return { buildingNames: {}, unitNames: {} };
    },
  };
}
