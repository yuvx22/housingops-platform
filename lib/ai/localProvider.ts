import {
  inspectionIssueCategories,
  inspectionPriorities,
  type InspectionIssueCategory,
} from "@/data/inspections";
import type { IssueAssignedTeam } from "@/data/issues";
import type { TaskTeam, TaskType } from "@/data/tasks";
import { BLOCKER_CATEGORIES } from "@/lib/inspection/extraction";
import { segmentAndExtract } from "@/lib/inspection/segmentation";

import { redactLikelyNames } from "./redact";
import type {
  AiDraftRequestInput,
  AiIssueTaskSuggestion,
  AiIssueTaskSuggestionInput,
  AiNotesProvider,
  AiRawDraftItem,
  ChatAnswerInput,
  InspectionExceptionSummaryInput,
} from "./types";

// Deterministic, offline, keyword-based drafting engine. This is the
// default provider whenever no ANTHROPIC_API_KEY is configured (see
// lib/ai/index.ts) so the AI notes assistant works with zero cloud
// dependency and zero setup for local development or the demo.
//
// Sprint 21: the actual clause-splitting/space-resolution/keyword-detection
// logic now lives in lib/inspection/{segmentation,extraction,vocabulary}.ts
// so it can be shared with the richer inspection-intelligence engine
// (lib/inspection/engine.ts) used by the new context-aware draft action —
// see docs/ai/EVALUATION_FOUNDATION.md and evals/ai/scenarios/inspectionExtraction.ts
// for why the old per-clause-in-isolation approach caused the founder's
// multi-space misattribution finding.

// Category -> recommended team maps for issue/task suggestions (Phase 3).
// Two separate maps because the Issue and Task team enums aren't identical
// (issues have "Pending Assignment", tasks have "Turn Desk" instead).
const ISSUE_TEAM_BY_CATEGORY: Record<InspectionIssueCategory, IssueAssignedTeam> = {
  Maintenance: "Maintenance",
  Cleaning: "Housekeeping",
  Paint: "Paint Crew",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance",
  "Mold/Moisture": "Maintenance",
  Furniture: "Maintenance",
  Appliance: "Maintenance",
  Safety: "Operations Lead",
  Other: "Pending Assignment",
};

const TASK_TEAM_BY_CATEGORY: Record<InspectionIssueCategory, TaskTeam> = {
  Maintenance: "Maintenance",
  Cleaning: "Housekeeping",
  Paint: "Paint Crew",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance",
  "Mold/Moisture": "Maintenance",
  Furniture: "Maintenance",
  Appliance: "Maintenance",
  Safety: "Operations Lead",
  Other: "Turn Desk",
};

const TASK_TYPE_BY_CATEGORY: Record<InspectionIssueCategory, TaskType> = {
  Maintenance: "Maintenance Follow-Up",
  Cleaning: "Cleaning Verification",
  Paint: "Maintenance Follow-Up",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance Follow-Up",
  "Mold/Moisture": "Maintenance Follow-Up",
  Furniture: "Maintenance Follow-Up",
  Appliance: "Maintenance Follow-Up",
  Safety: "Maintenance Follow-Up",
  Other: "General Operations",
};

const KNOWN_WORDS = new Set<string>([
  ...inspectionIssueCategories.map((category) => category.toLowerCase()),
  ...inspectionPriorities.map((priority) => priority.toLowerCase()),
  "kitchen",
  "bathroom",
  "bedroom",
  "living",
  "room",
  "closet",
  "sink",
  "faucet",
]);

export class LocalDeterministicProvider implements AiNotesProvider {
  readonly id = "local-deterministic" as const;

  async draftInspectionItems({ notes, availableSpaces }: AiDraftRequestInput): Promise<AiRawDraftItem[]> {
    // Clauses that can't be attributed to any space (segmentAndExtract's
    // unresolvedClauses) are intentionally omitted here rather than emitted
    // as an item with an empty/invented space — the richer context-aware
    // engine (lib/inspection/engine.ts) surfaces those for human review
    // instead of silently guessing or fabricating a placeholder finding.
    const { findings } = segmentAndExtract(notes, availableSpaces);

    return findings.map((finding) => ({
      ...finding,
      notes: redactLikelyNames(finding.notes, KNOWN_WORDS),
    }));
  }

  async suggestIssueTask({
    unitIdentifier,
    spaceName,
    itemLabel,
    status,
    category,
    priority,
    moveInBlocker,
    notes,
  }: AiIssueTaskSuggestionInput): Promise<AiIssueTaskSuggestion> {
    const resolvedCategory: InspectionIssueCategory = category || "Maintenance";
    const resolvedMoveInBlocker =
      moveInBlocker || (status === "Failed" && BLOCKER_CATEGORIES.includes(resolvedCategory));
    const safeNotes = redactLikelyNames(notes, KNOWN_WORDS);
    const taskSuggested =
      status === "Failed" && (resolvedMoveInBlocker || priority === "Urgent" || priority === "High");

    const suggestion: AiIssueTaskSuggestion = {
      title: `${resolvedCategory} issue — ${spaceName}`,
      description: safeNotes
        ? `${safeNotes} Detected from inspection finding: ${itemLabel} (${status}).`
        : `Detected from inspection finding: ${itemLabel} (${status}).`,
      category: resolvedCategory,
      priority,
      moveInBlocker: resolvedMoveInBlocker,
      recommendedTeam: ISSUE_TEAM_BY_CATEGORY[resolvedCategory],
      taskSuggested,
    };

    if (taskSuggested) {
      suggestion.task = {
        title: `Follow up: ${resolvedCategory} in ${spaceName}`,
        taskType: TASK_TYPE_BY_CATEGORY[resolvedCategory],
        assignedTeam: TASK_TEAM_BY_CATEGORY[resolvedCategory],
        priority,
        instructions: `Verify and resolve the ${resolvedCategory} finding in ${spaceName} (${unitIdentifier}). Confirm before marking complete.`,
      };
    }

    return suggestion;
  }

  async answerOperationalQuestion({ deterministicAnswer }: ChatAnswerInput): Promise<string> {
    // The local provider never invents phrasing — the deterministic answer
    // built in app code from real queries already is the answer.
    return deterministicAnswer;
  }

  async summarizeInspectionExceptions({ deterministicSummary }: InspectionExceptionSummaryInput): Promise<string> {
    return deterministicSummary;
  }
}
