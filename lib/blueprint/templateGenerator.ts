import ExcelJS from "exceljs";

import { ALL_SHEET_NAMES, BLUEPRINT_SHEETS, INSTRUCTIONS_SHEET_NAME, type SheetSpec } from "./workbookSchema";

// Generates HousingOps_Blueprint_Template.xlsx (Sprint 22, Section 3) --
// the first official Blueprint Lite onboarding workbook. Uses a real XLSX
// library (exceljs) rather than a renamed CSV, and is generated directly
// from workbookSchema.ts so the template can never drift from what
// parser.ts actually expects.

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
const HEADER_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: "FFFFFFFF" } };
const REQUIRED_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: "FFB91C1C" } };

function addDataSheet(workbook: ExcelJS.Workbook, spec: SheetSpec): void {
  const sheet = workbook.addWorksheet(spec.name, { views: [{ state: "frozen", ySplit: 1 }] });

  sheet.columns = spec.columns.map((column) => ({
    header: column.header,
    key: column.header,
    width: Math.max(18, column.header.length + 4),
  }));

  const headerRow = sheet.getRow(1);
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
  });

  // Example row (row 2) -- greyed out visually via a comment rather than a
  // real data row, so parser.ts never mistakes it for actual data. Comments
  // carry the column's requirement/description directly in the workbook so
  // an implementation contact doesn't need to cross-reference a separate
  // document while filling this in.
  spec.columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    const requiredLine = column.required ? "REQUIRED" : "Optional";
    cell.note = {
      texts: [
        { font: REQUIRED_FONT, text: `${requiredLine}\n` },
        { text: `${column.description}\n\nExample: ${column.example || "(none)"}` },
      ],
    } as ExcelJS.Comment;
  });

  const exampleRow = sheet.addRow(Object.fromEntries(spec.columns.map((column) => [column.header, column.example])));
  exampleRow.eachCell((cell) => {
    cell.font = { italic: true, color: { argb: "FF64748B" } };
  });
  exampleRow.outlineLevel = 1; // collapsible example row in Excel's grouping UI
}

function addInstructionsSheet(workbook: ExcelJS.Workbook): void {
  const sheet = workbook.addWorksheet(INSTRUCTIONS_SHEET_NAME);
  sheet.columns = [{ width: 100 }];

  const lines: string[] = [
    "HousingOps Blueprint Lite — Onboarding Workbook",
    "",
    "This workbook describes your institution's housing structure so HousingOps can generate a working demo/test environment from it. Fill in one row per real-world item (one row per building, one row per unit, etc.) on each of the sheets listed in the tabs below.",
    "",
    "How to fill this in:",
    "  1. Start with the Organization sheet — one row describing your institution.",
    "  2. Add Properties, then Buildings (each building points at a property_key).",
    "  3. Add Floor_Plans, then Spaces (each space points at a floor_plan_key).",
    "  4. Add Units (each unit points at a building_key and a floor_plan_key).",
    "  5. Add Inspection_Items (what gets checked, per space category or per specific space).",
    "  6. Optionally add Terminology (rename how HousingOps displays a standard term) and Roles (which HousingOps roles this demo uses).",
    "",
    "Stable-key guidance:",
    "  Every *_key column (org_key, property_key, building_key, floor_plan_key, space_key, unit_key) is a permanent internal identifier — short, lowercase, letters/numbers/hyphens only (e.g. \"hall-a\", \"bedroom-a\"). Once HousingOps has generated an environment from a key, renaming the matching display_name/display_label later does NOT change history tied to that key. Never reuse a key for a different real-world item.",
    "",
    "Validation expectations:",
    "  HousingOps checks this workbook before generating anything. It will refuse to generate an environment if there are unresolved ERRORs (missing required fields, duplicate keys, a row referencing a key that doesn't exist elsewhere in the workbook). WARNINGs and AMBIGUITY findings won't block generation but should be reviewed — HousingOps never silently guesses when two things might be the same (e.g. \"Bedroom A\" and \"Bed Space A\" are treated as different unless you declare one as an alias of the other).",
    "",
    "Required vs. optional columns are marked in each sheet's column headers — hover over a header cell to see its full description and an example value. Every sheet is pre-filled with one example row to show the expected format; replace or delete it.",
    "",
    "Do not add extra sheets, rename existing sheet tabs, or use formulas in any cell — HousingOps only reads plain values from the sheets listed above.",
  ];

  lines.forEach((line, index) => {
    const cell = sheet.getCell(index + 1, 1);
    cell.value = line;
    if (index === 0) cell.font = { bold: true, size: 14 };
  });
}

export async function generateBlueprintTemplateWorkbook(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HousingOps";
  workbook.created = new Date();

  addInstructionsSheet(workbook);
  for (const sheet of BLUEPRINT_SHEETS) addDataSheet(workbook, sheet);

  return workbook;
}

export async function writeBlueprintTemplateFile(filePath: string): Promise<void> {
  const workbook = await generateBlueprintTemplateWorkbook();
  await workbook.xlsx.writeFile(filePath);
}

// A workbook using the exact same sheet/column schema as the public
// template (Section 4: "populate ABC_University_Blueprint.xlsx using the
// exact same public template/schema"), but filled with real data rows
// instead of a single greyed-out example row. Row values are keyed by
// column header, matching workbookSchema.ts exactly.
export async function generateFilledBlueprintWorkbook(
  rowsBySheetName: Record<string, Record<string, string | number>[]>,
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HousingOps";
  workbook.created = new Date();

  addInstructionsSheet(workbook);
  for (const spec of BLUEPRINT_SHEETS) {
    const sheet = workbook.addWorksheet(spec.name, { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = spec.columns.map((column) => ({
      header: column.header,
      key: column.header,
      width: Math.max(18, column.header.length + 4),
    }));
    const headerRow = sheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = HEADER_FILL;
      cell.font = HEADER_FONT;
    });
    for (const row of rowsBySheetName[spec.name] ?? []) sheet.addRow(row);
  }

  return workbook;
}

export async function writeFilledBlueprintWorkbookFile(
  filePath: string,
  rowsBySheetName: Record<string, Record<string, string | number>[]>,
): Promise<void> {
  const workbook = await generateFilledBlueprintWorkbook(rowsBySheetName);
  await workbook.xlsx.writeFile(filePath);
}

export { ALL_SHEET_NAMES };
