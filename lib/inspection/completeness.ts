import type { InspectionTemplateSpace } from "@/data/inspections";

import type { RawFinding } from "./segmentation";

// Inspection completeness engine (Sprint 21, Section 10 of the work order).
// HousingOps already knows the unit's full required checklist
// (data/inspections.ts's getInspectionTemplate) -- this computes which
// required space/item combinations a dictation (or the manual form) has
// actually addressed, so an RA and the review UI can see "37/42 required
// items verified" instead of only finding out about gaps after submission.
//
// This deliberately measures *coverage*, not speed: a space is "addressed"
// only when at least one finding/response exists for one of its items, and
// completeness is reported per unit, never blended into a single "you're
// done" boolean, so the review UI can highlight exactly which spaces still
// need attention (Section 10: "optimize for verified completeness, not
// faster completion").

export type CompletenessGap = {
  spaceName: string;
  itemLabel: string;
};

export type CompletenessResult = {
  requiredTotal: number;
  verifiedCount: number;
  gaps: CompletenessGap[];
};

// `addressedSpaces` is the set of space names that have at least one
// finding/response recorded — from dictation-derived findings, the manual
// form, or both combined. This engine only checks space-level coverage
// (matching the granularity the dictation pipeline can actually attribute
// today); per-checklist-item coverage from voice alone is a known future
// refinement once findings map to specific checklist items rather than
// whole spaces (see structuralValidation.ts's checklistItemLabels note).
export function computeCompleteness(
  template: InspectionTemplateSpace[],
  addressedSpaces: ReadonlySet<string>,
): CompletenessResult {
  let requiredTotal = 0;
  let verifiedCount = 0;
  const gaps: CompletenessGap[] = [];

  for (const space of template) {
    const spaceAddressed = addressedSpaces.has(space.name);

    for (const item of space.items) {
      requiredTotal += 1;
      if (spaceAddressed) {
        verifiedCount += 1;
      } else {
        gaps.push({ spaceName: space.name, itemLabel: item.label });
      }
    }
  }

  return { requiredTotal, verifiedCount, gaps };
}

export function addressedSpacesFromFindings(findings: RawFinding[]): Set<string> {
  return new Set(findings.map((finding) => finding.space));
}
