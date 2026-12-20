import { sanitizedInventorySample } from "./sanitized-sample";
import type {
  ImportedFloorPlanSummary,
  NormalizedImportRecord,
  SanitizedFloorPlanCode,
  SanitizedImportRecord,
} from "./types";
import {
  getNormalizedUnitContextKey,
  normalizeImportRecords,
} from "./normalization";
import { validateSanitizedImportRecords } from "./validation";

export type ImportedFloorPlanDistribution = ImportedFloorPlanSummary & {
  percentage: number;
};

export type ImportedPhysicalUnit = {
  id: string;
  organization: string;
  location: string;
  housingArea: string;
  building: string;
  floor: string;
  physicalUnit: string;
  floorPlanCode: SanitizedFloorPlanCode;
  unitType: SanitizedImportRecord["unitType"];
  bathroomArrangement: SanitizedImportRecord["bathroomArrangement"];
  bedroomOrBedSpaces: string[];
  sharedSuiteId?: string;
  sharedBathGroupId?: string;
  commonSpaces: string[];
  inspectableSpaces: string[];
};

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values)).sort((first, second) =>
    first.localeCompare(second),
  );
}

function getActiveNormalizedRecords(records: SanitizedImportRecord[]) {
  return normalizeImportRecords(records).filter((record) => !record.ignored);
}

export function getSanitizedInventorySample() {
  return sanitizedInventorySample;
}

export function getValidatedSanitizedInventorySample() {
  return validateSanitizedImportRecords(sanitizedInventorySample);
}

export function getImportedLocations(records = sanitizedInventorySample) {
  return uniqueSorted(getActiveNormalizedRecords(records).map((record) => record.location));
}

export function getImportedBuildings(records = sanitizedInventorySample) {
  return uniqueSorted(
    getActiveNormalizedRecords(records).map((record) => record.normalizedBuilding),
  );
}

export function getImportedFloors(records = sanitizedInventorySample) {
  return uniqueSorted(
    getActiveNormalizedRecords(records).map((record) => record.normalizedFloor),
  );
}

export function getImportedUnitTypes(records = sanitizedInventorySample) {
  return uniqueSorted(getActiveNormalizedRecords(records).map((record) => record.unitType));
}

export function getImportedFloorPlanCodes(records = sanitizedInventorySample) {
  return uniqueSorted(
    getActiveNormalizedRecords(records).map((record) => record.floorPlanCode),
  );
}

export function getImportedPhysicalUnits(records = sanitizedInventorySample) {
  const units = new Map<string, ImportedPhysicalUnit>();

  getActiveNormalizedRecords(records).forEach((record) => {
    const key = getNormalizedUnitContextKey(record);
    const existing = units.get(key);
    const bedroomOrBedSpaces = record.normalizedBedroomOrRoom
      ? [record.normalizedBedroomOrRoom]
      : [];

    if (existing) {
      units.set(key, {
        ...existing,
        bedroomOrBedSpaces: uniqueSorted([
          ...existing.bedroomOrBedSpaces,
          ...bedroomOrBedSpaces,
        ]),
        commonSpaces: uniqueSorted([...existing.commonSpaces, ...record.commonSpaces]),
        inspectableSpaces: uniqueSorted([
          ...existing.inspectableSpaces,
          ...getInspectableSpacesForImportRecord(record),
        ]),
      });
      return;
    }

    units.set(key, {
      id: key,
      organization: record.organization,
      location: record.location,
      housingArea: record.housingArea,
      building: record.normalizedBuilding,
      floor: record.normalizedFloor,
      physicalUnit: record.normalizedPhysicalUnit,
      floorPlanCode: record.floorPlanCode,
      unitType: record.unitType,
      bathroomArrangement: record.bathroomArrangement,
      bedroomOrBedSpaces,
      sharedSuiteId: record.sharedSuiteId,
      sharedBathGroupId: record.sharedBathGroupId,
      commonSpaces: uniqueSorted(record.commonSpaces),
      inspectableSpaces: getInspectableSpacesForImportRecord(record),
    });
  });

  return Array.from(units.values()).sort((first, second) =>
    first.physicalUnit.localeCompare(second.physicalUnit),
  );
}

export function getImportedPhysicalUnitCount(records = sanitizedInventorySample) {
  return getImportedPhysicalUnits(records).length;
}

export function getImportedBedroomOrBedSpaceCount(
  records = sanitizedInventorySample,
) {
  return getImportedPhysicalUnits(records).reduce(
    (sum, unit) => sum + unit.bedroomOrBedSpaces.length,
    0,
  );
}

export function getImportedCommonSpaceCount(records = sanitizedInventorySample) {
  return uniqueSorted(
    getActiveNormalizedRecords(records).flatMap((record) =>
      record.commonSpaces.map(
        (space) =>
          `${record.location}::${record.normalizedBuilding}::${record.normalizedFloor}::${space}`,
      ),
    ),
  ).length;
}

export function getInspectableSpacesForImportRecord(
  record: SanitizedImportRecord | NormalizedImportRecord,
) {
  const normalizedBedroomOrRoom =
    "normalizedBedroomOrRoom" in record
      ? record.normalizedBedroomOrRoom
      : record.bedroomOrBedSpace;

  return uniqueSorted([
    ...(normalizedBedroomOrRoom ? [normalizedBedroomOrRoom] : []),
    ...record.commonSpaces,
  ]);
}

export function getImportedFloorPlanSummaries(
  records = sanitizedInventorySample,
): ImportedFloorPlanSummary[] {
  const summaries = new Map<SanitizedFloorPlanCode, ImportedFloorPlanSummary>();
  const activeRecords = getActiveNormalizedRecords(records);

  activeRecords.forEach((record) => {
    const existing = summaries.get(record.floorPlanCode) ?? {
      floorPlanCode: record.floorPlanCode,
      physicalUnitCount: 0,
      bedroomOrBedSpaceCount: 0,
      buildings: [],
    };

    summaries.set(record.floorPlanCode, {
      floorPlanCode: record.floorPlanCode,
      physicalUnitCount: getImportedPhysicalUnits(
        activeRecords.filter(
          (candidate) => candidate.floorPlanCode === record.floorPlanCode,
        ),
      ).length,
      bedroomOrBedSpaceCount: activeRecords.filter(
        (candidate) =>
          candidate.floorPlanCode === record.floorPlanCode &&
          candidate.normalizedBedroomOrRoom,
      ).length,
      buildings: uniqueSorted([...existing.buildings, record.normalizedBuilding]),
    });
  });

  return Array.from(summaries.values()).sort((first, second) =>
    first.floorPlanCode.localeCompare(second.floorPlanCode),
  );
}

export function getImportedFloorPlanDistribution(
  records = sanitizedInventorySample,
): ImportedFloorPlanDistribution[] {
  const totalPhysicalUnits = getImportedPhysicalUnitCount(records);

  return getImportedFloorPlanSummaries(records).map((summary) => ({
    ...summary,
    percentage:
      totalPhysicalUnits === 0
        ? 0
        : Math.round((summary.physicalUnitCount / totalPhysicalUnits) * 100),
  }));
}

export function getImportedBuildingsForFloorPlan(
  floorPlanCode: SanitizedFloorPlanCode,
  records = sanitizedInventorySample,
) {
  return uniqueSorted(
    getActiveNormalizedRecords(records)
      .filter((record) => record.floorPlanCode === floorPlanCode)
      .map((record) => record.normalizedBuilding),
  );
}
