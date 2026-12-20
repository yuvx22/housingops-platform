// Shared status-derivation for a finalized inspection (Sprint 24, Section 3).
// A finalized inspection is complete either when every template item
// received a response (the legacy Pass/Failed/Not Applicable model) or when
// the RA has confirmed all listed spaces were reviewed under the
// exception-only model -- allSpacesReviewed, when provided, always wins,
// since under exception-only capture most items are intentionally never
// "answered" and answeredCount < totalItemCount is normal, not a sign of an
// incomplete inspection.
export function deriveInspectionStatus(
  finalize: boolean,
  allSpacesReviewed: boolean | undefined,
  answeredCount: number,
  totalItemCount: number,
  anyBlocker: boolean,
) {
  if (!finalize) return "Scheduled";
  const isComplete = allSpacesReviewed ?? answeredCount >= totalItemCount;
  if (!isComplete) return "In Progress";
  return anyBlocker ? "Reinspection Required" : "Completed";
}
