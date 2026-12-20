import type {
  NormalizedImportRecord,
  NormalizedSleepingSpaceLabel,
  SanitizedFloorPlanCode,
  SanitizedImportRecord,
  StandardBedroomLabel,
  UnitCodeParseResult,
} from "./types";

const standardBedroomLabels: StandardBedroomLabel[] = ["A", "B", "C", "D"];
const apartmentBedroomFloorPlans: Record<
  SanitizedFloorPlanCode,
  StandardBedroomLabel[]
> = {
  "4X4": ["A", "B", "C", "D"],
  "4X2": ["A", "B", "C", "D"],
  "2X2": ["A", "B"],
  "2X1": ["A", "B"],
  "Studio (1A)": [],
  "1X1 S": [],
  "Traditional Residence Hall": [],
  "Private Bathroom": [],
  "Shared Bathroom": [],
  Suite: [],
  Loft: [],
  Townhome: [],
  Custom: [],
};

function compactLabel(value: string) {
  return value
    .trim()
    .replace(/^bedroom\s+/i, "")
    .replace(/^room\s+/i, "")
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function titleCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`)
    .join(" ");
}

function inferFloorFromNumber(value: string) {
  const match = value.match(/\d/);

  return match ? `Floor ${match[0]}` : undefined;
}

function isResidenceHallRecord(record: SanitizedImportRecord) {
  return (
    record.unitType === "Residence Hall Room" ||
    record.unitType === "Shared-Bath Room" ||
    record.floorPlanCode === "Traditional Residence Hall" ||
    record.floorPlanCode === "Shared Bathroom" ||
    record.floorPlanCode === "Private Bathroom"
  );
}

export function isFirstImportIgnoredSpaceLabel(value?: string) {
  if (!value) {
    return false;
  }

  const label = compactLabel(value);

  return (
    /^FLEX\s*\d*$/i.test(label) ||
    /^[A-D]2$/.test(label) ||
    /^[A-D]\s*FLEX$/i.test(label)
  );
}

export function normalizeBedroomLabel(
  value?: string,
): NormalizedSleepingSpaceLabel | undefined {
  if (!value) {
    return undefined;
  }

  const label = compactLabel(value);
  const standardMatch = label.match(/^([A-D])(?:[12])?$/);

  if (standardMatch) {
    const label = standardMatch[1] as StandardBedroomLabel;

    return standardBedroomLabels.includes(label) ? label : undefined;
  }

  if (label === "STUDIO" || label === "SLEEPING SPACE") {
    return "Sleeping Space";
  }

  if (label === "ROOM") {
    return "Room";
  }

  return titleCase(value) as NormalizedSleepingSpaceLabel;
}

export function getStandardBedroomsForFloorPlan(
  floorPlanCode: SanitizedFloorPlanCode,
) {
  return apartmentBedroomFloorPlans[floorPlanCode] ?? [];
}

export function parseUnitCode(
  record: SanitizedImportRecord,
): UnitCodeParseResult {
  const source = record.sourceUnitCode?.trim() || record.physicalUnit.trim();
  const parts = source.split("-").map((part) => part.trim()).filter(Boolean);

  if (isResidenceHallRecord(record) && parts.length >= 2) {
    const [building, roomNumber, bedroomOrRoom] = parts;

    if (/^\d+$/.test(roomNumber)) {
      return {
        building,
        floor: inferFloorFromNumber(roomNumber),
        physicalUnit: `${building} Room ${roomNumber}`,
        bedroomOrRoom,
      };
    }
  }

  const harborviewBuildingMatch = source.match(
    /^(?:Building\s*)?(\d+)-(\d{3,5})(?:-([A-D](?:[12])?|Flex\s*\d+))?$/i,
  );

  if (record.location === "Harborview" && harborviewBuildingMatch) {
    const [, buildingNumber, unitNumber, bedroomOrRoom] = harborviewBuildingMatch;

    return {
      building: `Building ${buildingNumber}`,
      floor: inferFloorFromNumber(unitNumber),
      physicalUnit: unitNumber,
      bedroomOrRoom,
    };
  }

  const crestlineUnitMatch = source.match(
    /^(\d{4})(?:-([A-D](?:[12])?|Flex\s*\d+|Studio))?$/i,
  );

  if (record.location === "Crestline Village" && crestlineUnitMatch) {
    const [, unitNumber, bedroomOrRoom] = crestlineUnitMatch;

    return {
      floor: inferFloorFromNumber(unitNumber),
      physicalUnit: unitNumber,
      bedroomOrRoom,
    };
  }

  return {};
}

export function inferFloorForRecord(record: SanitizedImportRecord) {
  return parseUnitCode(record).floor ?? record.floor;
}

export function normalizeImportRecord(
  record: SanitizedImportRecord,
): NormalizedImportRecord {
  const parsedCode = parseUnitCode(record);
  const rawBedroomOrRoom =
    parsedCode.bedroomOrRoom ?? record.bedroomOrBedSpace ?? undefined;
  const ignored = isFirstImportIgnoredSpaceLabel(rawBedroomOrRoom);
  const normalizedBedroomOrRoom =
    record.unitType === "Studio"
      ? "Sleeping Space"
      : isResidenceHallRecord(record)
        ? "Room"
        : normalizeBedroomLabel(rawBedroomOrRoom);

  return {
    ...record,
    building: parsedCode.building ?? record.building,
    floor: parsedCode.floor ?? record.floor,
    physicalUnit: parsedCode.physicalUnit ?? record.physicalUnit,
    bedroomOrBedSpace: rawBedroomOrRoom,
    normalizedBuilding: parsedCode.building ?? record.building,
    normalizedFloor: parsedCode.floor ?? record.floor,
    normalizedPhysicalUnit: parsedCode.physicalUnit ?? record.physicalUnit,
    normalizedBedroomOrRoom: ignored ? undefined : normalizedBedroomOrRoom,
    ignored,
    ignoredReason: ignored
      ? "Flex or secondary split-space labels are ignored during the first real import."
      : undefined,
  };
}

export function normalizeImportRecords(records: SanitizedImportRecord[]) {
  return records.map((record) => normalizeImportRecord(record));
}

export function getNormalizedUnitContextKey(record: NormalizedImportRecord) {
  return [
    record.organization,
    record.location,
    record.housingArea,
    record.normalizedBuilding,
    record.normalizedFloor,
    record.normalizedPhysicalUnit,
  ].join("::");
}
