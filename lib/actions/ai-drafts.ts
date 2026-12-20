"use server";

import {
  getInventorySpaceNames,
  getVerifiedInventoryBuildingById,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import {
  getInspectionTemplate,
  inspectionIssueCategories,
  inspectionPriorities,
  type InspectionIssueCategory,
  type InspectionItemStatus,
  type InspectionPriority,
} from "@/data/inspections";
import { getAiNotesProvider } from "@/lib/ai";
import { createRateLimiter } from "@/lib/ai/rateLimiter";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { addressedSpacesFromFindings, computeCompleteness } from "@/lib/inspection/completeness";
import { segmentAndExtract } from "@/lib/inspection/segmentation";
import type { InspectionCompletenessSummary } from "@/lib/inspection/types";

export type GenerateInspectionDraftInput = {
  buildingId: string;
  unitId: string;
  notes: string;
};

export type AiDraftItem = {
  id: string;
  space: string;
  status: InspectionItemStatus;
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

export type GenerateInspectionDraftResult =
  | { error: string }
  | {
      success: true;
      provider: "local-deterministic" | "anthropic";
      items: AiDraftItem[];
      droppedNotes: string[];
      // Sentences/clauses the dictation intelligence engine could not
      // attribute to any real space at all (Section 3/11: surfaced for
      // human review rather than silently discarded or guessed). Only
      // populated for the local deterministic engine, which is the one
      // with real segmentation visibility into unattributed clauses — see
      // lib/inspection/segmentation.ts.
      unresolvedNotes: string[];
      // Correction/backtracking operations the engine applied while
      // parsing the dictation (Section 6), for review-time transparency.
      correctionsApplied: string[];
      completeness: InspectionCompletenessSummary;
    };

const statusValues: InspectionItemStatus[] = ["Pass", "Needs Attention", "Failed", "Not Applicable"];
const MAX_NOTES_LENGTH = 4000;
const isRateLimited = createRateLimiter(60_000, 8);

export async function generateInspectionDraft(
  input: GenerateInspectionDraftInput,
): Promise<GenerateInspectionDraftResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to use the AI notes assistant." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot use the AI notes assistant.` };
  }

  if (isRateLimited(user.id)) {
    return {
      error:
        "Too many AI draft requests in a short time. Wait a moment and try again, or enter items manually below.",
    };
  }

  const notes = input.notes.trim();
  if (!notes) {
    return { error: "Enter or dictate some inspection notes first." };
  }
  if (notes.length > MAX_NOTES_LENGTH) {
    return {
      error: `Notes are too long for the AI draft (max ${MAX_NOTES_LENGTH} characters). Shorten them or enter items manually.`,
    };
  }

  const building = getVerifiedInventoryBuildingById(input.buildingId);
  const unit = getVerifiedInventoryUnitById(building, input.unitId);
  if (!building || !unit) {
    return { error: "Select a valid building and unit before generating an AI draft." };
  }

  const availableSpaces = getInventorySpaceNames(unit);
  const provider = getAiNotesProvider();

  let rawItems;
  try {
    rawItems = await provider.draftInspectionItems({ notes, availableSpaces });
  } catch (error) {
    console.error("AI notes draft failed:", error);
    return {
      error: "The AI draft failed to generate. You can still enter inspection items manually below.",
    };
  }

  if (!Array.isArray(rawItems)) {
    return { error: "The AI draft returned an unexpected format. Enter inspection items manually below." };
  }

  const items: AiDraftItem[] = [];
  const droppedNotes: string[] = [];

  rawItems.forEach((raw, index) => {
    // Guardrail: every AI-suggested space must map to a real inspectable
    // space on the actual selected unit. A hallucinated or unresolved space
    // is dropped and surfaced as a note — never shown to the RA as if real.
    const validSpace = typeof raw?.space === "string" && availableSpaces.includes(raw.space);
    if (!validSpace) {
      droppedNotes.push(
        raw?.space
          ? `AI suggested "${raw.space}", which isn't a real space on this unit — dropped.`
          : "AI produced a finding that couldn't be tied to a recognizable space on this unit — dropped.",
      );
      return;
    }

    const status: InspectionItemStatus = statusValues.includes(raw.status) ? raw.status : "Needs Attention";
    const category: InspectionIssueCategory | "" =
      raw.category && inspectionIssueCategories.includes(raw.category) ? raw.category : "";
    const priority: InspectionPriority = inspectionPriorities.includes(raw.priority) ? raw.priority : "Medium";

    items.push({
      id: `ai-draft-${Date.now()}-${index}`,
      space: raw.space,
      status,
      category,
      priority,
      moveInBlocker: Boolean(raw.moveInBlocker),
      notes: typeof raw.notes === "string" ? raw.notes.slice(0, 500) : "",
    });
  });

  // Unresolved-clause and correction-log visibility currently only exists
  // for the local deterministic engine's real segmentation pass (see
  // lib/inspection/segmentation.ts) — re-run cheaply here (deterministic,
  // no cost) purely to surface that detail without widening the
  // AiNotesProvider interface both providers implement.
  const unresolvedNotes: string[] = [];
  const correctionsApplied: string[] = [];
  if (provider.id === "local-deterministic") {
    const segmentation = segmentAndExtract(notes, availableSpaces);
    unresolvedNotes.push(...segmentation.unresolvedClauses);
    correctionsApplied.push(...segmentation.correctionsApplied, ...segmentation.unresolvedCorrections);
  }

  const template = getInspectionTemplate(unit);
  const completeness = computeCompleteness(template, addressedSpacesFromFindings(items));

  return {
    success: true,
    provider: provider.id,
    items,
    droppedNotes,
    unresolvedNotes,
    correctionsApplied,
    completeness,
  };
}
