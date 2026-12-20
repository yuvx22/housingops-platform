import type { InspectionTemplateSpace } from "@/data/inspections";

import { redactLikelyNames } from "@/lib/ai/redact";

import { addressedSpacesFromFindings, computeCompleteness } from "./completeness";
import { segmentAndExtract } from "./segmentation";
import { validateFindings } from "./structuralValidation";
import type {
  DraftFinding,
  InspectionIntelligenceDraft,
  InspectionSessionContext,
} from "./types";

// Top-level inspection-intelligence orchestrator (Sprint 21). This is the
// single entrypoint the new context-aware server action
// (lib/actions/inspection-intelligence.ts) calls -- it wires together every
// piece built this sprint (segmentation + corrections, structural
// validation, completeness) into the one structured draft shape the review/
// confirmation UI renders, per Section 11 of the work order. Guided and
// rapid mode both flow through this same function; only how `initialSpace`
// is seeded differs (see segmentation.ts's `segmentAndExtract`).

const KNOWN_WORDS_PLACEHOLDER = new Set<string>();

let nextId = 0;
function makeId(prefix: string): string {
  nextId += 1;
  return `${prefix}-${Date.now()}-${nextId}`;
}

export function runInspectionIntelligence(input: {
  context: InspectionSessionContext;
  transcript: string;
  template: InspectionTemplateSpace[];
}): InspectionIntelligenceDraft {
  const availableSpaces = input.template.map((space) => space.name);
  const initialSpace = input.context.mode === "guided" ? input.context.spacesInOrder[input.context.currentSpaceIndex] : undefined;

  const { findings: rawFindings, unresolvedClauses, correctionsApplied } = segmentAndExtract(
    input.transcript,
    availableSpaces,
    initialSpace,
  );

  const { valid, invalid } = validateFindings(rawFindings, availableSpaces);

  const findings: DraftFinding[] = valid.map((finding) => ({
    ...finding,
    // redactLikelyNames merges in the shared housing vocabulary itself
    // (lib/inspection/vocabulary.ts) -- the caller-supplied set here is
    // only for any extra terms specific to this call site, of which there
    // currently are none.
    notes: redactLikelyNames(finding.notes, KNOWN_WORDS_PLACEHOLDER),
    id: makeId("finding"),
    confirmed: false,
  }));

  const completeness = computeCompleteness(input.template, addressedSpacesFromFindings(findings));

  return {
    context: input.context,
    findings,
    unresolvedObservations: unresolvedClauses.map((text) => ({ id: makeId("unresolved"), text })),
    corrections: correctionsApplied.map((description) => ({ id: makeId("correction"), description })),
    completeness,
    rejectedFindings: invalid,
  };
}
