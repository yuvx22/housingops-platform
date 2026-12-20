import type { Blueprint } from "@/lib/blueprint/types";

// Deterministic dry-run generation plan (Sprint 22, Section 9). Pure
// function over a Blueprint -- no database access, no side effects. Lets a
// founder/developer see exactly what compileBlueprint() is about to create
// BEFORE any row is written, and lets tests assert exact counts.

export type GenerationPlan = {
  organizationCount: 1;
  propertyCount: number;
  buildingCount: number;
  floorPlanCount: number;
  unitCount: number;
  // Total PHYSICAL spaces that will be generated: for each unit, one space
  // row per space-template row on that unit's floor plan.
  spaceCount: number;
  inspectionConfigItemCount: number;
  terminologyMappingCount: number;
  roleCount: number;
  relationships: {
    buildingsByProperty: Record<string, number>;
    unitsByBuilding: Record<string, number>;
    unitsByFloorPlan: Record<string, number>;
  };
};

export function buildGenerationPlan(blueprint: Blueprint): GenerationPlan {
  const spaceTemplateCountByFloorPlan = new Map<string, number>();
  for (const space of blueprint.spaces) {
    spaceTemplateCountByFloorPlan.set(
      space.floorPlanKey,
      (spaceTemplateCountByFloorPlan.get(space.floorPlanKey) ?? 0) + 1,
    );
  }

  const buildingsByProperty: Record<string, number> = {};
  for (const building of blueprint.buildings) {
    buildingsByProperty[building.propertyKey] = (buildingsByProperty[building.propertyKey] ?? 0) + 1;
  }

  const unitsByBuilding: Record<string, number> = {};
  const unitsByFloorPlan: Record<string, number> = {};
  let spaceCount = 0;
  for (const unit of blueprint.units) {
    unitsByBuilding[unit.buildingKey] = (unitsByBuilding[unit.buildingKey] ?? 0) + 1;
    unitsByFloorPlan[unit.floorPlanKey] = (unitsByFloorPlan[unit.floorPlanKey] ?? 0) + 1;
    spaceCount += spaceTemplateCountByFloorPlan.get(unit.floorPlanKey) ?? 0;
  }

  return {
    organizationCount: 1,
    propertyCount: blueprint.properties.length,
    buildingCount: blueprint.buildings.length,
    floorPlanCount: blueprint.floorPlans.length,
    unitCount: blueprint.units.length,
    spaceCount,
    inspectionConfigItemCount: blueprint.inspectionItems.length,
    terminologyMappingCount: blueprint.terminology.length,
    roleCount: blueprint.roles.length,
    relationships: { buildingsByProperty, unitsByBuilding, unitsByFloorPlan },
  };
}

export function describeGenerationPlan(plan: GenerationPlan): string {
  const lines: string[] = [];
  lines.push("Will create:");
  lines.push(`  ${plan.organizationCount} organization`);
  lines.push(`  ${plan.propertyCount} propert${plan.propertyCount === 1 ? "y" : "ies"}`);
  lines.push(`  ${plan.buildingCount} building${plan.buildingCount === 1 ? "" : "s"}`);
  lines.push(`  ${plan.floorPlanCount} floor plan${plan.floorPlanCount === 1 ? "" : "s"}`);
  lines.push(`  ${plan.unitCount} unit${plan.unitCount === 1 ? "" : "s"}`);
  lines.push(`  ${plan.spaceCount} space${plan.spaceCount === 1 ? "" : "s"}`);
  lines.push(`  ${plan.inspectionConfigItemCount} inspection configuration entr${plan.inspectionConfigItemCount === 1 ? "y" : "ies"}`);
  lines.push(`  ${plan.terminologyMappingCount} terminology mapping${plan.terminologyMappingCount === 1 ? "" : "s"}`);
  lines.push(`  ${plan.roleCount} role assignment${plan.roleCount === 1 ? "" : "s"}`);
  return lines.join("\n");
}
