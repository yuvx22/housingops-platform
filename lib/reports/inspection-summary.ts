import { getInspectionDetailById } from "@/lib/queries/inspections";

export function getInspectionSummaryReportData(inspectionId: string) {
  const inspection = getInspectionDetailById(inspectionId);
  if (!inspection) return null;

  return {
    generatedAt: new Date().toISOString(),
    inspection,
  };
}

export type InspectionSummaryReportData = NonNullable<ReturnType<typeof getInspectionSummaryReportData>>;

export function inspectionSummaryReportToCsvRows(data: InspectionSummaryReportData) {
  const rows: (string | number)[][] = [["Space", "Item", "Status", "Priority", "Move-in Blocker", "Notes"]];

  for (const section of data.inspection.sections) {
    for (const item of section.items) {
      rows.push([
        section.name,
        item.label,
        item.status,
        item.priority,
        item.moveInBlocker ? "Yes" : "No",
        item.notes,
      ]);
    }
  }

  return rows;
}
