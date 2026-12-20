import { getBuildingUnits, unitBuildings, type UnitBuilding, type UnitDetail } from "@/data/units";

// Entity-name resolution against real inventory identifiers, using ONLY
// data/units.ts's structural (non-database) fields. This is deliberately
// zero-DB-query: resolving "which building/unit is this question about" must
// stay cheap even across the full portfolio, so the (potentially several)
// database-backed enrichment calls a matched capability makes afterward stay
// scoped to exactly one building/unit -- see Sprint 19/20's "avoid obvious
// N+1 query behavior" requirement.

export type ResolvedBuilding = { buildingId: string; buildingName: string };

// Returns every real building whose display name appears verbatim
// (case-insensitive) in the question, longest name first so a more specific
// match (e.g. "Birchwood Commons") is preferred over a shorter overlapping one
// if the naming ever collides.
export function resolveBuildingsByName(question: string): ResolvedBuilding[] {
  const lower = question.toLowerCase();
  return unitBuildings
    .filter((building) => building.name && lower.includes(building.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)
    .map((building) => ({ buildingId: building.id, buildingName: building.name }));
}

export function resolvePrimaryBuilding(question: string): ResolvedBuilding | undefined {
  return resolveBuildingsByName(question)[0];
}

export function getStructuralBuildingById(buildingId: string): UnitBuilding | undefined {
  return unitBuildings.find((building) => building.id === buildingId);
}

export type ResolvedUnit = {
  buildingId: string;
  buildingName: string;
  unitId: string;
  identifier: string;
};

// Returns the single best-matching real unit whose identifier appears
// verbatim (case-insensitive) in the question -- longest identifier match
// wins, so "Birchwood Room 5102" isn't shadowed by a shorter accidental
// substring elsewhere. Scans structural (non-DB) unit lists only.
export function resolveUnitByIdentifier(question: string): ResolvedUnit | undefined {
  const lower = question.toLowerCase();
  let best: ResolvedUnit | undefined;

  for (const building of unitBuildings) {
    const units: UnitDetail[] = getBuildingUnits(building);
    for (const unit of units) {
      if (!unit.identifier || !lower.includes(unit.identifier.toLowerCase())) continue;
      if (!best || unit.identifier.length > best.identifier.length) {
        best = { buildingId: building.id, buildingName: building.name, unitId: unit.id, identifier: unit.identifier };
      }
    }
  }

  return best;
}
