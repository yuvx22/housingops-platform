import ExcelJS from "exceljs";

import { ALL_SHEET_NAMES, BLUEPRINT_SHEETS, DATA_SHEET_NAMES } from "./workbookSchema";

// Deterministic workbook parser (Sprint 22, Section 5). This stage ONLY
// turns a raw workbook into plain parsed rows -- it does no relationship
// validation, no normalization, and (critically) NO DATABASE WRITES. See
// normalize.ts for "parsed rows -> canonical Blueprint" and validate.ts for
// structural checks; keeping this stage dumb and side-effect-free is what
// makes the whole pipeline (Upload -> Validate -> Review -> Preview -> Dry
// Run -> Generate) safely re-runnable and inspectable at each step.

export type ParsedRow = {
  sheet: string;
  // 1-based row number as it appears in Excel (header is row 1) so
  // downstream messages can say "Units row 14".
  rowNumber: number;
  values: Record<string, unknown>;
};

export type ParsedSheet = {
  name: string;
  // The header row exactly as found, in column order -- used to detect a
  // missing/renamed required column before even looking at data rows.
  headers: string[];
  rows: ParsedRow[];
};

export type ParsedWorkbookIssue = {
  message: string;
};

export type ParsedWorkbook = {
  sourceWorkbook: string;
  sheets: Record<string, ParsedSheet>;
  // Sheets present in the file that aren't part of the Blueprint schema at
  // all (Section 14: "unexpected sheets" is an untrusted-input safety
  // concern, not just a typo) -- surfaced to validate.ts as a WARNING
  // rather than silently ignored or silently parsed.
  unexpectedSheetNames: string[];
  // Sheets the schema expects that the workbook doesn't have.
  missingSheetNames: string[];
  parserIssues: ParsedWorkbookIssue[];
};

// Reads a cell's resolved value without ever evaluating a formula itself --
// exceljs never executes formula logic; for a formula cell it only ever
// exposes the cached result Excel last computed and saved. This still
// treats formula presence as parser-visible information (parserIssues)
// rather than silently trusting the cached result, per Section 14's "never
// execute workbook formulas/macros".
function readCellValue(cell: ExcelJS.Cell, issues: ParsedWorkbookIssue[], location: string): unknown {
  const raw = cell.value;
  if (raw === null || raw === undefined) return undefined;

  if (typeof raw === "object" && "formula" in raw) {
    issues.push({ message: `${location}: cell contains a formula, not a plain value -- using its last saved result only, formulas are never evaluated by HousingOps.` });
    return (raw as ExcelJS.CellFormulaValue).result ?? undefined;
  }
  if (typeof raw === "object" && "richText" in raw) {
    return (raw as ExcelJS.CellRichTextValue).richText.map((part) => part.text).join("");
  }
  if (typeof raw === "object" && "text" in raw && "hyperlink" in raw) {
    return (raw as ExcelJS.CellHyperlinkValue).text;
  }
  if (raw instanceof Date) return raw.toISOString();

  return raw;
}

function isRowEffectivelyEmpty(values: Record<string, unknown>): boolean {
  return Object.values(values).every((value) => value === undefined || value === null || String(value).trim() === "");
}

function extractSheet(worksheet: ExcelJS.Worksheet, spec: (typeof BLUEPRINT_SHEETS)[number], parserIssues: ParsedWorkbookIssue[]): ParsedSheet {
  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell) => {
    const text = String(cell.value ?? "").trim();
    if (text) headers.push(text);
  });

  const expectedHeaders = new Set(spec.columns.map((column) => column.header));
  for (const expected of expectedHeaders) {
    if (!headers.includes(expected)) {
      parserIssues.push({ message: `${spec.name}: expected column "${expected}" not found in the header row.` });
    }
  }

  const columnIndexByHeader = new Map<string, number>();
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const text = String(cell.value ?? "").trim();
    if (text) columnIndexByHeader.set(text, colNumber);
  });

  const rows: ParsedRow[] = [];
  const lastRow = worksheet.lastRow?.number ?? 1;
  for (let rowNumber = 2; rowNumber <= lastRow; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values: Record<string, unknown> = {};
    for (const [header, colNumber] of columnIndexByHeader) {
      values[header] = readCellValue(row.getCell(colNumber), parserIssues, `${spec.name} row ${rowNumber}, column "${header}"`);
    }
    if (isRowEffectivelyEmpty(values)) continue;
    rows.push({ sheet: spec.name, rowNumber, values });
  }

  return { name: spec.name, headers, rows };
}

export async function parseBlueprintWorkbook(buffer: Buffer, sourceWorkbook: string): Promise<ParsedWorkbook> {
  const workbook = new ExcelJS.Workbook();
  const parserIssues: ParsedWorkbookIssue[] = [];

  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);

  const sheetNamesInFile = workbook.worksheets.map((sheet) => sheet.name);
  const unexpectedSheetNames = sheetNamesInFile.filter((name) => !ALL_SHEET_NAMES.includes(name));
  const missingSheetNames = DATA_SHEET_NAMES.filter((name) => !sheetNamesInFile.includes(name));

  const sheets: Record<string, ParsedSheet> = {};
  for (const spec of BLUEPRINT_SHEETS) {
    const worksheet = workbook.getWorksheet(spec.name);
    if (!worksheet) continue;
    sheets[spec.name] = extractSheet(worksheet, spec, parserIssues);
  }

  return {
    sourceWorkbook,
    sheets,
    unexpectedSheetNames,
    missingSheetNames,
    parserIssues,
  };
}
