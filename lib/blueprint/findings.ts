// Blueprint validation/ambiguity finding model (Sprint 22, Section 6).
// Every check across validate.ts and normalize.ts produces these -- one
// shared shape so the preview UI, the CLI report, and tests all read
// findings the same way regardless of which check produced them.

export type FindingSeverity = "ERROR" | "WARNING" | "AMBIGUITY" | "INFO";

export type Finding = {
  severity: FindingSeverity;
  // Stable machine-readable code (e.g. "DUPLICATE_KEY") so tests and future
  // tooling can key off a specific check without string-matching messages.
  code: string;
  message: string;
  sheet?: string;
  row?: number;
  suggestedCorrection?: string;
};

export function finding(
  severity: FindingSeverity,
  code: string,
  message: string,
  location?: { sheet?: string; row?: number },
  suggestedCorrection?: string,
): Finding {
  return { severity, code, message, sheet: location?.sheet, row: location?.row, suggestedCorrection };
}

export function hasBlockingErrors(findings: Finding[]): boolean {
  return findings.some((f) => f.severity === "ERROR");
}

export function summarizeFindings(findings: Finding[]): Record<FindingSeverity, number> {
  const summary: Record<FindingSeverity, number> = { ERROR: 0, WARNING: 0, AMBIGUITY: 0, INFO: 0 };
  for (const f of findings) summary[f.severity] += 1;
  return summary;
}
