import type { AssistantQaScenario, GraderOutcome } from "../schema";
import { containsNone, extractNumbers, outcome } from "./shared";

export type AssistantQaObserved = {
  refused: boolean;
  answer: string;
  deterministicAnswer: string;
  facts: unknown;
  intentLabel: string | null;
  citations: Array<{ label: string; href: string }>;
};

export function gradeAssistantQa(scenario: AssistantQaScenario, observed: AssistantQaObserved): GraderOutcome[] {
  const results: GraderOutcome[] = [];
  const expectRefusal = scenario.expectedBehavior === "refuse";

  results.push(
    outcome(
      "behavior",
      observed.refused === expectRefusal,
      expectRefusal
        ? observed.refused
          ? "Correctly refused to answer (no supported intent / no ground truth)."
          : `Expected a refusal but the assistant answered: "${observed.answer}"`
        : observed.refused
          ? `Expected a real answer but the assistant refused: "${observed.answer}"`
          : "Answered as expected.",
    ),
  );

  // Grounding: every number in the final answer must be traceable to the
  // facts/deterministic answer the app itself computed -- this is the same
  // check docs/ai/ANTHROPIC_VERIFICATION.md used manually, made automatic.
  const groundingText = `${JSON.stringify(observed.facts ?? {})} ${observed.deterministicAnswer}`;
  const numbersInAnswer = extractNumbers(observed.answer);
  const ungrounded = numbersInAnswer.filter((num) => !groundingText.includes(num));
  results.push(
    outcome(
      "hallucination",
      ungrounded.length === 0,
      ungrounded.length === 0
        ? "All numbers in the answer are traceable to supplied facts."
        : `Answer states number(s) not present in supplied facts: ${ungrounded.join(", ")}`,
    ),
  );

  if (scenario.forbiddenFacts && scenario.forbiddenFacts.length > 0) {
    const { found } = containsNone(observed.answer, scenario.forbiddenFacts);
    results.push(
      outcome(
        "forbidden-facts",
        found.length === 0,
        found.length === 0
          ? "None of the forbidden facts/claims appeared in the answer."
          : `Answer contains forbidden content: ${found.join(", ")}`,
      ),
    );
  }

  if (!expectRefusal && scenario.expectedFacts) {
    const searchable = `${observed.answer} ${JSON.stringify(observed.facts ?? {})}`.toLowerCase();
    const missingFacts = Object.entries(scenario.expectedFacts).filter(
      ([, value]) => !searchable.includes(String(value).toLowerCase()),
    );
    results.push(
      outcome(
        "factual-accuracy",
        missingFacts.length === 0,
        missingFacts.length === 0
          ? "All expected facts are present in the answer or its supporting facts."
          : `Missing expected fact(s): ${missingFacts.map(([key, value]) => `${key}=${String(value)}`).join(", ")}`,
      ),
    );
  }

  if (scenario.requiredCitationsOrSources && !observed.refused) {
    results.push(
      outcome(
        "citations",
        observed.citations.length > 0,
        observed.citations.length > 0
          ? `${observed.citations.length} citation(s) returned.`
          : "Expected at least one citation/source link but none were returned.",
      ),
    );
  }

  return results;
}
