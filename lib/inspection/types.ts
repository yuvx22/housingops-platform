import type { RawFinding } from "./segmentation";

// Strongly typed inspection-session/context model (Sprint 21, Section 3 of
// the work order). Plain, JSON-serializable data only -- no classes, no
// Sets/Maps -- so it can live in client component state, cross a server
// action boundary, or (later) be persisted as an explicit draft without any
// adapter layer. Nothing in this file is a database record: a session is
// always draft state until a human reviews and applies it via the existing
// saveInspection action (lib/actions/inspections.ts), exactly like the
// pre-Sprint-21 AI notes assistant draft flow.

export type InspectionMode = "guided" | "rapid";

// Where the RA is *right now* within the unit's ordered checklist. In
// "guided" mode this pointer drives the UI (Section 5: "Bedroom A -> Window/
// Blinds" is always explicit); in "rapid" mode it's advisory only -- the
// segmentation engine (segmentation.ts) determines space attribution from
// the dictation itself, not from this pointer.
export type InspectionSessionContext = {
  propertyName: string;
  buildingName: string;
  unitIdentifier: string;
  floorPlanLabel: string;
  spacesInOrder: string[];
  currentSpaceIndex: number;
  mode: InspectionMode;
};

export type DraftFinding = RawFinding & {
  id: string;
  // Draft-until-confirmed (Section 3): a finding derived from speech is
  // never treated as equivalent to a human-entered inspection item until a
  // person explicitly reviews it -- see components/inspections/AiNotesAssistant.tsx's
  // existing "apply reviewed items" flow, which this extends rather than
  // replaces.
  confirmed: boolean;
};

export type UnresolvedObservation = {
  id: string;
  text: string;
};

export type CorrectionLogEntry = {
  id: string;
  description: string;
};

export type InspectionCompletenessSummary = {
  requiredTotal: number;
  verifiedCount: number;
  gaps: Array<{ spaceName: string; itemLabel: string }>;
};

// The full structured draft a review/confirmation UI (Section 11) renders.
// This is what both guided and rapid mode converge to before submission
// (Section 5) -- the UI and downstream validation never need to know which
// mode produced it.
export type InspectionIntelligenceDraft = {
  context: InspectionSessionContext;
  findings: DraftFinding[];
  unresolvedObservations: UnresolvedObservation[];
  corrections: CorrectionLogEntry[];
  completeness: InspectionCompletenessSummary;
  rejectedFindings: Array<{ finding: RawFinding; reasons: string[] }>;
};

export function createInspectionSession(input: {
  propertyName: string;
  buildingName: string;
  unitIdentifier: string;
  floorPlanLabel: string;
  spacesInOrder: string[];
  mode: InspectionMode;
}): InspectionSessionContext {
  return {
    propertyName: input.propertyName,
    buildingName: input.buildingName,
    unitIdentifier: input.unitIdentifier,
    floorPlanLabel: input.floorPlanLabel,
    spacesInOrder: input.spacesInOrder,
    currentSpaceIndex: input.spacesInOrder.length > 0 ? 0 : -1,
    mode: input.mode,
  };
}

export function currentSpaceName(context: InspectionSessionContext): string | undefined {
  return context.spacesInOrder[context.currentSpaceIndex];
}

export function advanceToNextSpace(context: InspectionSessionContext): InspectionSessionContext {
  const nextIndex = context.currentSpaceIndex + 1;
  if (nextIndex >= context.spacesInOrder.length) return context;
  return { ...context, currentSpaceIndex: nextIndex };
}

export function jumpToSpace(context: InspectionSessionContext, spaceName: string): InspectionSessionContext {
  const index = context.spacesInOrder.indexOf(spaceName);
  if (index === -1) return context;
  return { ...context, currentSpaceIndex: index };
}
