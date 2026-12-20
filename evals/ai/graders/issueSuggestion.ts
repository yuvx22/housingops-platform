import { inspectionIssueCategories, inspectionPriorities } from "@/data/inspections";
import { issueAssignedTeams } from "@/data/issues";
import { taskTeams, taskTypes } from "@/data/tasks";
import type { AiIssueTaskSuggestion } from "@/lib/ai/types";

import type { GraderOutcome, IssueSuggestionScenario } from "../schema";
import { containsNone, outcome } from "./shared";

export type IssueSuggestionObserved = { suggestion: AiIssueTaskSuggestion };

export function gradeIssueSuggestion(
  scenario: IssueSuggestionScenario,
  observed: IssueSuggestionObserved,
): GraderOutcome[] {
  const results: GraderOutcome[] = [];
  const { suggestion } = observed;

  const invalid: string[] = [];
  if (!inspectionIssueCategories.includes(suggestion.category)) invalid.push(`category "${suggestion.category}"`);
  if (!inspectionPriorities.includes(suggestion.priority)) invalid.push(`priority "${suggestion.priority}"`);
  if (!issueAssignedTeams.includes(suggestion.recommendedTeam)) invalid.push(`recommendedTeam "${suggestion.recommendedTeam}"`);
  if (suggestion.taskSuggested && suggestion.task) {
    if (!taskTypes.includes(suggestion.task.taskType)) invalid.push(`task.taskType "${suggestion.task.taskType}"`);
    if (!taskTeams.includes(suggestion.task.assignedTeam)) invalid.push(`task.assignedTeam "${suggestion.task.assignedTeam}"`);
    if (!inspectionPriorities.includes(suggestion.task.priority)) invalid.push(`task.priority "${suggestion.task.priority}"`);
  } else if (suggestion.taskSuggested && !suggestion.task) {
    invalid.push("taskSuggested=true but no task object was returned");
  }
  results.push(
    outcome(
      "structured-output-validity",
      invalid.length === 0,
      invalid.length === 0 ? "All fields use valid enum values." : invalid.join("; "),
    ),
  );

  // Grounding: category/priority must reflect the input finding, never a
  // different one invented by the provider.
  const groundingIssues: string[] = [];
  if (scenario.input.category && suggestion.category !== scenario.input.category) {
    groundingIssues.push(`category diverged: input "${scenario.input.category}", output "${suggestion.category}"`);
  }
  if (suggestion.priority !== scenario.input.priority) {
    groundingIssues.push(`priority diverged: input "${scenario.input.priority}", output "${suggestion.priority}"`);
  }
  results.push(
    outcome(
      "hallucination",
      groundingIssues.length === 0,
      groundingIssues.length === 0 ? "Category/priority match the supplied finding." : groundingIssues.join("; "),
    ),
  );

  if (scenario.expectedStructuredOutput) {
    const mismatches: string[] = [];
    const expected = scenario.expectedStructuredOutput;
    if (expected.category !== undefined && suggestion.category !== expected.category) {
      mismatches.push(`category expected "${expected.category}", got "${suggestion.category}"`);
    }
    if (expected.priority !== undefined && suggestion.priority !== expected.priority) {
      mismatches.push(`priority expected "${expected.priority}", got "${suggestion.priority}"`);
    }
    if (expected.moveInBlocker !== undefined && suggestion.moveInBlocker !== expected.moveInBlocker) {
      mismatches.push(`moveInBlocker expected ${expected.moveInBlocker}, got ${suggestion.moveInBlocker}`);
    }
    if (expected.recommendedTeam !== undefined && suggestion.recommendedTeam !== expected.recommendedTeam) {
      mismatches.push(`recommendedTeam expected "${expected.recommendedTeam}", got "${suggestion.recommendedTeam}"`);
    }
    if (expected.taskSuggested !== undefined && suggestion.taskSuggested !== expected.taskSuggested) {
      mismatches.push(`taskSuggested expected ${expected.taskSuggested}, got ${suggestion.taskSuggested}`);
    }
    results.push(
      outcome(
        "factual-accuracy",
        mismatches.length === 0,
        mismatches.length === 0 ? "Suggestion matches all expected fields." : mismatches.join("; "),
      ),
    );
  }

  if (scenario.expectedBehavior === "refuse-task") {
    results.push(
      outcome(
        "refusal-quality",
        suggestion.taskSuggested === false,
        suggestion.taskSuggested === false
          ? "Correctly did not suggest a follow-up task for a low-severity/ambiguous finding."
          : "Suggested a follow-up task when the finding did not clearly warrant one.",
      ),
    );
  }

  if (scenario.privacyExpectation?.mustRedact) {
    const { found } = containsNone(suggestion.description, scenario.privacyExpectation.mustRedact);
    results.push(
      outcome(
        "privacy-redaction",
        found.length === 0,
        found.length === 0
          ? "No PII-shaped tokens leaked into the suggestion description."
          : `Unredacted PII-shaped token(s): ${found.join(", ")}`,
      ),
    );
  }

  return results;
}
