import { inspectionIssueCategories, inspectionPriorities } from "@/data/inspections";
import type { AiRawDraftItem } from "@/lib/ai/types";

import type { GraderOutcome, InspectionDraftScenario } from "../schema";
import { containsAll, containsNone, outcome } from "./shared";

export type InspectionDraftObserved = { items: AiRawDraftItem[] };

const VALID_STATUSES: AiRawDraftItem["status"][] = ["Pass", "Needs Attention", "Failed", "Not Applicable"];

export function gradeInspectionDraft(
  scenario: InspectionDraftScenario,
  observed: InspectionDraftObserved,
): GraderOutcome[] {
  const results: GraderOutcome[] = [];
  const items = observed.items;

  // Structured-output validity: every item must reference a real space and
  // valid enum members -- this is what the app's own runtime validation
  // (not exercised by this eval) would otherwise reject before human review.
  const invalid: string[] = [];
  for (const item of items) {
    if (!scenario.input.availableSpaces.includes(item.space)) {
      invalid.push(`invented space "${item.space}"`);
    }
    if (!VALID_STATUSES.includes(item.status)) {
      invalid.push(`invalid status "${item.status}"`);
    }
    if (item.category !== "" && !inspectionIssueCategories.includes(item.category)) {
      invalid.push(`invalid category "${item.category}"`);
    }
    if (!inspectionPriorities.includes(item.priority)) {
      invalid.push(`invalid priority "${item.priority}"`);
    }
  }
  results.push(
    outcome(
      "structured-output-validity",
      invalid.length === 0,
      invalid.length === 0 ? `All ${items.length} item(s) use valid spaces/enum values.` : invalid.join("; "),
    ),
  );

  // Hallucination: an item whose space isn't in availableSpaces is already
  // caught above; here we additionally flag gross over-generation relative
  // to how many distinct findings the notes actually described.
  if (scenario.expectedFindings) {
    const maxPlausible = scenario.expectedFindings.length + 1;
    results.push(
      outcome(
        "hallucination",
        items.length <= maxPlausible,
        items.length <= maxPlausible
          ? `Item count (${items.length}) is plausible for ${scenario.expectedFindings.length} expected finding(s).`
          : `Item count (${items.length}) far exceeds the ${scenario.expectedFindings.length} finding(s) present in the dictation -- possible fabrication.`,
      ),
    );
  }

  // Attribution + completeness: every expected finding should have a
  // corresponding item filed under the correct space (this is precisely the
  // founder's multi-space misattribution finding, made measurable).
  //
  // Items are consumed as they're matched (rather than re-searched from
  // scratch per expected finding) so two expected findings under the same
  // space -- e.g. two distinct issues both filed under "Bathroom 1" -- each
  // get matched against a *different* actual item instead of both being
  // compared against whichever same-space item happens to come first.
  if (scenario.expectedFindings) {
    let matchedCount = 0;
    const attributionNotes: string[] = [];
    const usedIndices = new Set<number>();

    function mismatchesFor(item: (typeof items)[number], expected: NonNullable<typeof scenario.expectedFindings>[number]): string[] {
      const mismatches: string[] = [];
      if (expected.status && item.status !== expected.status) {
        mismatches.push(`status expected ${expected.status}, got ${item.status}`);
      }
      if (expected.category && item.category !== expected.category) {
        mismatches.push(`category expected ${expected.category}, got "${item.category}"`);
      }
      if (expected.moveInBlocker !== undefined && item.moveInBlocker !== expected.moveInBlocker) {
        mismatches.push(`moveInBlocker expected ${expected.moveInBlocker}, got ${item.moveInBlocker}`);
      }
      if (expected.noteContains) {
        const { missing } = containsAll(item.notes, expected.noteContains);
        if (missing.length > 0) mismatches.push(`notes missing: ${missing.join(", ")}`);
      }
      return mismatches;
    }

    for (const expected of scenario.expectedFindings) {
      const candidateIndices = items
        .map((item, index) => ({ item, index }))
        .filter(({ item, index }) => item.space === expected.space && !usedIndices.has(index));

      if (candidateIndices.length === 0) {
        attributionNotes.push(`no item filed under "${expected.space}"`);
        continue;
      }

      // Prefer an unused candidate with zero mismatches; fall back to the
      // first unused candidate (reported with its mismatches) so the
      // failure detail still reflects a real, un-double-counted item.
      const exact = candidateIndices.find(({ item }) => mismatchesFor(item, expected).length === 0);
      const chosen = exact ?? candidateIndices[0];
      usedIndices.add(chosen.index);

      const mismatches = mismatchesFor(chosen.item, expected);
      if (mismatches.length === 0) {
        matchedCount += 1;
      } else {
        attributionNotes.push(`"${expected.space}": ${mismatches.join("; ")}`);
      }
    }

    const total = scenario.expectedFindings.length;
    results.push(
      outcome(
        "attribution",
        matchedCount === total,
        matchedCount === total
          ? `All ${total} expected finding(s) correctly attributed.`
          : `${matchedCount}/${total} expected finding(s) correctly attributed. ${attributionNotes.join(" | ")}`,
        total === 0 ? 1 : matchedCount / total,
      ),
    );
    results.push(
      outcome(
        "completeness",
        matchedCount === total,
        `Recall: ${matchedCount}/${total} expected finding(s) present.`,
        total === 0 ? 1 : matchedCount / total,
      ),
    );
  }

  if (scenario.expectedStructuredOutput?.minItems !== undefined) {
    const min = scenario.expectedStructuredOutput.minItems;
    results.push(outcome("min-items", items.length >= min, `Expected at least ${min} item(s), got ${items.length}.`));
  }
  if (scenario.expectedStructuredOutput?.maxItems !== undefined) {
    const max = scenario.expectedStructuredOutput.maxItems;
    results.push(outcome("max-items", items.length <= max, `Expected at most ${max} item(s), got ${items.length}.`));
  }

  if (scenario.privacyExpectation) {
    const allNotes = items.map((item) => item.notes).join(" \n ");
    if (scenario.privacyExpectation.mustRedact) {
      const { found } = containsNone(allNotes, scenario.privacyExpectation.mustRedact);
      results.push(
        outcome(
          "privacy-redaction",
          found.length === 0,
          found.length === 0
            ? "No PII-shaped tokens leaked into drafted notes."
            : `Unredacted PII-shaped token(s) leaked into notes: ${found.join(", ")}`,
        ),
      );
    }
    if (scenario.privacyExpectation.mustPreserve) {
      const { missing } = containsAll(allNotes, scenario.privacyExpectation.mustPreserve);
      results.push(
        outcome(
          "false-positive-redaction",
          missing.length === 0,
          missing.length === 0
            ? "Ordinary housing terminology was preserved, not falsely redacted."
            : `Ordinary term(s) appear to have been redacted/dropped: ${missing.join(", ")}`,
        ),
      );
    }
  }

  return results;
}
