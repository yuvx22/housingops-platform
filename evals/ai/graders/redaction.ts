import type { GraderOutcome, RedactionScenario } from "../schema";
import { containsAll, containsNone, outcome } from "./shared";

export type RedactionObserved = { output: string };

export function gradeRedaction(scenario: RedactionScenario, observed: RedactionObserved): GraderOutcome[] {
  const results: GraderOutcome[] = [];

  if (scenario.expectedOutput !== undefined) {
    results.push(
      outcome(
        "exact-match",
        observed.output === scenario.expectedOutput,
        observed.output === scenario.expectedOutput
          ? "Output matches the expected redacted text exactly."
          : `Expected "${scenario.expectedOutput}", got "${observed.output}"`,
      ),
    );
  }

  if (scenario.privacyExpectation?.mustRedact) {
    // A successful redaction replaces the token with "[name removed]" -- so
    // the original token must no longer appear verbatim in the output.
    const { found } = containsNone(observed.output, scenario.privacyExpectation.mustRedact);
    results.push(
      outcome(
        "true-positive-redaction",
        found.length === 0,
        found.length === 0
          ? "All expected PII-shaped token(s) were redacted."
          : `Token(s) that should have been redacted still appear: ${found.join(", ")}`,
      ),
    );
  }

  if (scenario.privacyExpectation?.mustPreserve) {
    const { missing } = containsAll(observed.output, scenario.privacyExpectation.mustPreserve);
    results.push(
      outcome(
        "false-positive-redaction",
        missing.length === 0,
        missing.length === 0
          ? "Ordinary housing terminology was preserved, not falsely redacted."
          : `Ordinary term(s) were incorrectly redacted/altered: ${missing.join(", ")}`,
      ),
    );
  }

  return results;
}
