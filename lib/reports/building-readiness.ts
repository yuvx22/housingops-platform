import { getBuildingReadinessSummary } from "@/data/units";
import { getEnrichedBuildingUnits, getEnrichedUnitBuildings } from "@/lib/queries/units";

export function getBuildingReadinessReportData(buildingId?: string) {
  const allBuildings = getEnrichedUnitBuildings();
  const buildings = buildingId ? allBuildings.filter((building) => building.id === buildingId) : allBuildings;

  const rows = buildings.flatMap((building) =>
    getEnrichedBuildingUnits(building).map((unit) => ({
      buildingName: building.name,
      unitIdentifier: unit.identifier,
      readinessStatus: unit.readinessStatus,
      openIssueCount: unit.openIssueCount,
      workCategory: unit.workCategory,
      assignedTeam: unit.assignedTeam,
      lastInspectionDate: unit.lastInspectionDate,
    })),
  );

  const summary = getBuildingReadinessSummary(buildings.flatMap((building) => getEnrichedBuildingUnits(building)));

  return {
    scope: buildingId ? (buildings[0]?.name ?? "Unknown building") : "Portfolio",
    generatedAt: new Date().toISOString(),
    summary,
    rows,
  };
}

export type BuildingReadinessReportData = ReturnType<typeof getBuildingReadinessReportData>;

export function buildingReadinessReportToCsvRows(data: BuildingReadinessReportData) {
  return [
    ["Building", "Unit", "Readiness Status", "Open Issues", "Work Category", "Assigned Team", "Last Inspection"],
    ...data.rows.map((row) => [
      row.buildingName,
      row.unitIdentifier,
      row.readinessStatus,
      row.openIssueCount,
      row.workCategory,
      row.assignedTeam,
      row.lastInspectionDate,
    ]),
  ];
}
