import { inspectionIssueCategories, inspectionPriorities, type InspectionItemStatus } from "@/data/inspections";

import type { RawFinding } from "./segmentation";

// Deterministic structural validation (Sprint 21, Section 9 of the work
// order). HousingOps already knows a unit's real space/checklist structure
// (data/inspections.ts's getInspectionTemplate) -- this module is the gate
// that stops a hallucinated or malformed AI-derived finding from ever
// reaching a human reviewer as if it were legitimate. It never mutates a
// finding; it only classifies each one as valid or explains why not.

const VALID_STATUSES: InspectionItemStatus[] = ["Pass", "Needs Attention", "Failed", "Not Applicable"];

export type ValidationIssue = {
  finding: RawFinding;
  reasons: string[];
};

export type StructuralValidationResult = {
  valid: RawFinding[];
  invalid: ValidationIssue[];
};

// `availableSpaces` and `checklistItemLabels` are always derived from the
// unit's real inspection template (data/inspections.ts), never from model
// output -- this is what makes validation deterministic rather than another
// layer of guessing.
export function validateFindings(findings: RawFinding[], availableSpaces: string[]): StructuralValidationResult {
  const valid: RawFinding[] = [];
  const invalid: ValidationIssue[] = [];

  for (const finding of findings) {
    const reasons: string[] = [];

    if (!availableSpaces.includes(finding.space)) {
      reasons.push(`"${finding.space}" is not a real space on this unit.`);
    }
    if (!VALID_STATUSES.includes(finding.status)) {
      reasons.push(`"${finding.status}" is not a valid inspection status.`);
    }
    if (finding.category !== "" && !inspectionIssueCategories.includes(finding.category)) {
      reasons.push(`"${finding.category}" is not a valid issue category.`);
    }
    if (!inspectionPriorities.includes(finding.priority)) {
      reasons.push(`"${finding.priority}" is not a valid priority.`);
    }

    if (reasons.length === 0) {
      valid.push(finding);
    } else {
      invalid.push({ finding, reasons });
    }
  }

  return { valid, invalid };
}
