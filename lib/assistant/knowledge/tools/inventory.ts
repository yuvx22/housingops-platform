import { unitBuildings } from "@/data/units";

import type { KnowledgeAnswer } from "../types";

// Inventory domain -- purely structural facts (unit/building/floor counts).
// Zero database queries: data/units.ts's structural fields are computed
// once at module load and never depend on live operational state, so these
// are the cheapest, fastest tools in the whole knowledge layer.

export function totalUnits(): KnowledgeAnswer {
  const total = unitBuildings.reduce((sum, building) => sum + building.totalUnits, 0);

  return {
    intentLabel: "inventory.total_units",
    deterministicAnswer: `HousingOps currently tracks ${total} unit${total === 1 ? "" : "s"} across ${unitBuildings.length} building${unitBuildings.length === 1 ? "" : "s"}.`,
    facts: { metric: "total_units", value: total, buildingCount: unitBuildings.length, provenance: ["inventory"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function buildingCount(): KnowledgeAnswer {
  const total = unitBuildings.length;

  return {
    intentLabel: "inventory.building_count",
    deterministicAnswer: `HousingOps currently tracks ${total} building${total === 1 ? "" : "s"}.`,
    facts: { metric: "building_count", value: total, provenance: ["inventory"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function totalFloorCount(): KnowledgeAnswer {
  const total = unitBuildings.reduce((sum, building) => sum + building.floorCount, 0);

  return {
    intentLabel: "inventory.total_floor_count",
    deterministicAnswer: `HousingOps currently tracks ${total} floor${total === 1 ? "" : "s"} across ${unitBuildings.length} building${unitBuildings.length === 1 ? "" : "s"}.`,
    facts: { metric: "total_floor_count", value: total, provenance: ["inventory"] },
    citations: [{ label: "Units workspace", href: "/units" }],
  };
}

export function unitsInBuilding(buildingId: string, buildingName: string): KnowledgeAnswer {
  const building = unitBuildings.find((candidate) => candidate.id === buildingId);
  const total = building?.totalUnits ?? 0;

  return {
    intentLabel: "inventory.units_in_building",
    deterministicAnswer: `${buildingName} has ${total} unit${total === 1 ? "" : "s"}.`,
    facts: { metric: "units_in_building", buildingId, buildingName, value: total, provenance: ["inventory"] },
    citations: [{ label: buildingName, href: `/units/${buildingId}` }],
  };
}

export function compareUnitCounts(
  buildings: Array<{ buildingId: string; buildingName: string }>,
): KnowledgeAnswer {
  const counts = buildings.map(({ buildingId, buildingName }) => ({
    buildingId,
    buildingName,
    units: unitBuildings.find((candidate) => candidate.id === buildingId)?.totalUnits ?? 0,
  }));

  const summary = counts.map((entry) => `${entry.buildingName} (${entry.units} unit${entry.units === 1 ? "" : "s"})`).join(" vs. ");

  return {
    intentLabel: "inventory.compare_unit_counts",
    deterministicAnswer: `Unit counts: ${summary}.`,
    facts: { metric: "compare_unit_counts", value: counts, provenance: ["inventory"] },
    citations: counts.map((entry) => ({ label: entry.buildingName, href: `/units/${entry.buildingId}` })),
  };
}
