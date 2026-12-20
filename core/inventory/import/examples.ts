import {
  getStandardBedroomsForFloorPlan,
  inferFloorForRecord,
  normalizeBedroomLabel,
  normalizeImportRecords,
  parseUnitCode,
} from "./normalization";
import { sanitizedInventorySample } from "./sanitized-sample";

export type NormalizationExample = {
  label: string;
  input: string;
  expected: string;
  actual: string;
  passes: boolean;
};

function example(
  label: string,
  input: string,
  expected: string,
  actual: string | undefined,
): NormalizationExample {
  return {
    label,
    input,
    expected,
    actual: actual ?? "undefined",
    passes: actual === expected,
  };
}

const [harborviewA1, , harborviewBuilding4, crestline1101, crestline1201] =
  sanitizedInventorySample;
const aspenA = sanitizedInventorySample.find(
  (record) => record.sourceUnitCode === "Aspen-10101-A",
);
const aspenA2 = sanitizedInventorySample.find(
  (record) => record.sourceUnitCode === "Aspen-10101-A2",
);
const flexRecord = sanitizedInventorySample.find(
  (record) => record.sourceUnitCode === "1102-Flex 1",
);

const normalizedSample = normalizeImportRecords(sanitizedInventorySample);

export const normalizationExamples: NormalizationExample[] = [
  example("Bedroom A1 normalizes to A", "A1", "A", normalizeBedroomLabel("A1")),
  example("Bedroom A2 normalizes to A", "A2", "A", normalizeBedroomLabel("A2")),
  example(
    "Harborview Building1-1101-A1 resolves unit",
    "Building1-1101-A1",
    "1101",
    parseUnitCode(harborviewA1).physicalUnit,
  ),
  example(
    "Harborview Building1-1101-A2 is ignored in first import",
    "Building1-1101-A2",
    "true",
    String(normalizedSample.find((record) => record.sourceUnitCode === "Building1-1101-A2")?.ignored),
  ),
  example(
    "Harborview 4-401 resolves building",
    "4-401-A1",
    "Building 4",
    parseUnitCode(harborviewBuilding4).building,
  ),
  example(
    "Crestline 1101 infers Floor 1",
    "1101-A1",
    "Floor 1",
    inferFloorForRecord(crestline1101),
  ),
  example(
    "Crestline 1201 infers Floor 2",
    "1201-B1",
    "Floor 2",
    inferFloorForRecord(crestline1201),
  ),
  example(
    "Aspen A room resolves physical room",
    "Aspen-10101-A",
    "Aspen Room 10101",
    aspenA ? parseUnitCode(aspenA).physicalUnit : undefined,
  ),
  example(
    "Aspen A2 duplicate is ignored",
    "Aspen-10101-A2",
    "true",
    String(aspenA2 ? normalizeImportRecords([aspenA2])[0].ignored : undefined),
  ),
  example(
    "Flex record is ignored",
    "1102-Flex 1",
    "true",
    String(flexRecord ? normalizeImportRecords([flexRecord])[0].ignored : undefined),
  ),
  example(
    "4X4 expected bedroom count",
    "4X4",
    "4",
    String(getStandardBedroomsForFloorPlan("4X4").length),
  ),
  example(
    "2X1 expected bedroom count",
    "2X1",
    "2",
    String(getStandardBedroomsForFloorPlan("2X1").length),
  ),
];

export const normalizationExamplesPass = normalizationExamples.every(
  (item) => item.passes,
);
