import type {
  BathroomArrangement,
  ImportValidationIssue,
  ImportValidationResult,
  SanitizedFloorPlanCode,
  SanitizedImportRecord,
  SanitizedUnitType,
} from "./types";

export const supportedFloorPlanCodes: SanitizedFloorPlanCode[] = [
  "4X2",
  "2X1",
  "Studio (1A)",
  "1X1 S",
  "Traditional Residence Hall",
  "Private Bathroom",
  "Shared Bathroom",
  "Suite",
  "Loft",
  "4X4",
  "2X2",
  "Townhome",
  "Custom",
];

export const supportedUnitTypes: SanitizedUnitType[] = [
  "Apartment",
  "Residence Hall Room",
  "Shared-Bath Room",
  "Private Suite",
  "Loft",
  "Studio",
  "Townhome",
  "Common Space",
  "Custom",
];

export const supportedBathroomArrangements: BathroomArrangement[] = [
  "Private",
  "Shared",
  "Suite",
  "Hall",
  "None",
  "Custom",
];

const forbiddenFieldNames = [
  "resident",
  "student",
  "name",
  "email",
  "phone",
  "booking",
  "occupancy",
  "person",
  "uin",
  "idNumber",
];

const requiredFields: Array<keyof SanitizedImportRecord> = [
  "organization",
  "location",
  "housingArea",
  "building",
  "floor",
  "physicalUnit",
  "floorPlanCode",
  "unitType",
  "bathroomArrangement",
  "commonSpaces",
];

export function isSupportedFloorPlanCode(
  value: string,
): value is SanitizedFloorPlanCode {
  return supportedFloorPlanCodes.includes(value as SanitizedFloorPlanCode);
}

export function normalizeFloorPlanCode(value: string): SanitizedFloorPlanCode {
  const normalized = value.trim().toLowerCase();

  if (normalized === "studio" || normalized === "1a" || normalized === "studio 1a") {
    return "Studio (1A)";
  }

  const match = supportedFloorPlanCodes.find(
    (code) => code.toLowerCase() === normalized,
  );

  return match ?? "Custom";
}

function resolvesToSupportedFloorPlanCode(value: string) {
  const normalized = value.trim().toLowerCase();

  if (normalized === "studio" || normalized === "1a" || normalized === "studio 1a") {
    return true;
  }

  return supportedFloorPlanCodes.some(
    (code) => code.toLowerCase() === normalized,
  );
}

function hasForbiddenKeys(record: Record<string, unknown>) {
  return Object.keys(record).filter((key) => {
    const normalizedKey = key.toLowerCase();

    return forbiddenFieldNames.some((forbidden) =>
      normalizedKey.includes(forbidden.toLowerCase()),
    );
  });
}

export function validateSanitizedImportRecords(
  records: Array<Record<string, unknown>>,
): ImportValidationResult {
  const issues: ImportValidationIssue[] = [];
  const validRecords: SanitizedImportRecord[] = [];

  records.forEach((record, recordIndex) => {
    const forbiddenKeys = hasForbiddenKeys(record);

    forbiddenKeys.forEach((field) => {
      issues.push({
        recordIndex,
        field: "record",
        message: `Forbidden PII-like field "${field}" is not allowed in inventory imports.`,
      });
    });

    requiredFields.forEach((field) => {
      const value = record[field];

      if (
        value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim().length === 0)
      ) {
        issues.push({
          recordIndex,
          field,
          message: `${field} is required.`,
        });
      }
    });

    const floorPlanCode = normalizeFloorPlanCode(String(record.floorPlanCode ?? ""));
    const unitType = record.unitType;
    const bathroomArrangement = record.bathroomArrangement;
    const commonSpaces = record.commonSpaces;

    if (!resolvesToSupportedFloorPlanCode(String(record.floorPlanCode ?? ""))) {
      issues.push({
        recordIndex,
        field: "floorPlanCode",
        message: "Unsupported floor-plan code.",
      });
    }

    if (!supportedUnitTypes.includes(unitType as SanitizedUnitType)) {
      issues.push({
        recordIndex,
        field: "unitType",
        message: "Unsupported unit type.",
      });
    }

    if (
      !supportedBathroomArrangements.includes(
        bathroomArrangement as BathroomArrangement,
      )
    ) {
      issues.push({
        recordIndex,
        field: "bathroomArrangement",
        message: "Unsupported bathroom arrangement.",
      });
    }

    if (!Array.isArray(commonSpaces)) {
      issues.push({
        recordIndex,
        field: "commonSpaces",
        message: "commonSpaces must be an array of structural space names.",
      });
    }

    const recordHasIssue = issues.some((issue) => issue.recordIndex === recordIndex);

    if (!recordHasIssue) {
      validRecords.push({
        organization: String(record.organization),
        location: String(record.location),
        housingArea: String(record.housingArea),
        building: String(record.building),
        floor: String(record.floor),
        physicalUnit: String(record.physicalUnit),
        sourceUnitCode:
          record.sourceUnitCode === undefined
            ? undefined
            : String(record.sourceUnitCode),
        bedroomOrBedSpace:
          record.bedroomOrBedSpace === undefined
            ? undefined
            : String(record.bedroomOrBedSpace),
        floorPlanCode,
        unitType: unitType as SanitizedUnitType,
        bathroomArrangement: bathroomArrangement as BathroomArrangement,
        sharedSuiteId:
          record.sharedSuiteId === undefined
            ? undefined
            : String(record.sharedSuiteId),
        sharedBathGroupId:
          record.sharedBathGroupId === undefined
            ? undefined
            : String(record.sharedBathGroupId),
        commonSpaces: commonSpaces as string[],
      });
    }
  });

  return { validRecords, issues };
}
