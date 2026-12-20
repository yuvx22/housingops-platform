export type SanitizedFloorPlanCode =
  | "4X2"
  | "2X1"
  | "Studio (1A)"
  | "1X1 S"
  | "Traditional Residence Hall"
  | "Private Bathroom"
  | "Shared Bathroom"
  | "Suite"
  | "Loft"
  | "4X4"
  | "2X2"
  | "Townhome"
  | "Custom";

export type SanitizedUnitType =
  | "Apartment"
  | "Residence Hall Room"
  | "Shared-Bath Room"
  | "Private Suite"
  | "Loft"
  | "Studio"
  | "Townhome"
  | "Common Space"
  | "Custom";

export type BathroomArrangement =
  | "Private"
  | "Shared"
  | "Suite"
  | "Hall"
  | "None"
  | "Custom";

export type VerifiedHousingLocation = "Harborview" | "Crestline Village";

export type StandardBedroomLabel = "A" | "B" | "C" | "D";

export type NormalizedSleepingSpaceLabel =
  | StandardBedroomLabel
  | "Sleeping Space"
  | "Room";

export type SanitizedImportRecord = {
  organization: string;
  location: string;
  housingArea: string;
  building: string;
  floor: string;
  physicalUnit: string;
  sourceUnitCode?: string;
  bedroomOrBedSpace?: string;
  floorPlanCode: SanitizedFloorPlanCode;
  unitType: SanitizedUnitType;
  bathroomArrangement: BathroomArrangement;
  sharedSuiteId?: string;
  sharedBathGroupId?: string;
  commonSpaces: string[];
};

export type NormalizedImportRecord = SanitizedImportRecord & {
  normalizedBuilding: string;
  normalizedFloor: string;
  normalizedPhysicalUnit: string;
  normalizedBedroomOrRoom?: NormalizedSleepingSpaceLabel;
  ignored: boolean;
  ignoredReason?: string;
};

export type UnitCodeParseResult = {
  building?: string;
  floor?: string;
  physicalUnit?: string;
  bedroomOrRoom?: string;
};

export type ImportValidationIssue = {
  recordIndex: number;
  field: keyof SanitizedImportRecord | "record";
  message: string;
};

export type ImportValidationResult = {
  validRecords: SanitizedImportRecord[];
  issues: ImportValidationIssue[];
};

export type ImportedFloorPlanSummary = {
  floorPlanCode: SanitizedFloorPlanCode;
  physicalUnitCount: number;
  bedroomOrBedSpaceCount: number;
  buildings: string[];
};
