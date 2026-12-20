import { getRealInventoryAudit } from "@/core/inventory/import/real-inventory-template";

export function getInventoryAuditReportData() {
  return {
    generatedAt: new Date().toISOString(),
    audit: getRealInventoryAudit(),
  };
}

export type InventoryAuditReportData = ReturnType<typeof getInventoryAuditReportData>;

export function inventoryAuditReportToCsvRows(data: InventoryAuditReportData) {
  return [
    [
      "Building",
      "Location",
      "Housing Area",
      "Building Type",
      "Source Confidence",
      "Floors",
      "Units/Rooms",
      "Common Spaces",
    ],
    ...data.audit.buildings.map((building) => [
      building.displayName,
      building.location,
      building.housingArea,
      building.buildingType,
      building.sourceConfidence,
      building.floorCount,
      building.physicalUnitOrRoomCount,
      building.commonSpaceCount,
    ]),
  ];
}
