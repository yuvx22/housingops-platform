import { redactLikelyNames } from "@/lib/ai/redact";
import type { AiNotesProvider } from "@/lib/ai/types";
import { answerFromRealData } from "@/lib/assistant/groundedAnswers";
import { SUPPORTED_QUESTIONS } from "@/lib/assistant/exampleQuestions";
import { getRolePermissions } from "@/lib/auth/permissions";

import {
  gradeAssistantQa,
  gradeInspectionDraft,
  gradeIssueSuggestion,
  gradePermissionGate,
  gradeRedaction,
} from "./graders";
import { InstrumentedProvider } from "./providerInstrumentation";
import type { EvalScenario, GraderOutcome, ScenarioResult } from "./schema";

// Mirrors lib/actions/assistant-chat.ts's REFUSAL_TEXT construction exactly
// (that constant is private to the server action). Kept in one place, with
// this comment, so a future change to the real message is easy to notice and
// mirror here.
function buildRefusalText(): string {
  return `I don't have a way to answer that from real queryable data yet. Try one of these instead: ${SUPPORTED_QUESTIONS.join(" / ")}`;
}

function aggregate(
  graders: GraderOutcome[],
  latencyMs: number,
  scenario: EvalScenario,
  provider: AiNotesProvider["id"] | "n/a",
  extra: { model?: string; tokens?: { input: number; output: number }; estimatedCostUsd?: number } = {},
): ScenarioResult {
  const failures = graders.filter((g) => !g.pass).map((g) => `${g.grader}: ${g.detail}`);
  const score = graders.length === 0 ? 1 : graders.reduce((sum, g) => sum + g.score, 0) / graders.length;

  return {
    scenarioId: scenario.id,
    category: scenario.category,
    feature: scenario.feature,
    provider,
    model: extra.model,
    status: failures.length === 0 ? "pass" : "fail",
    score,
    latencyMs,
    tokens: extra.tokens,
    estimatedCostUsd: extra.estimatedCostUsd,
    graders,
    failures,
    notes: scenario.notes,
  };
}

function errorResult(scenario: EvalScenario, provider: AiNotesProvider["id"] | "n/a", latencyMs: number, error: unknown): ScenarioResult {
  const message = error instanceof Error ? error.message : String(error);
  return {
    scenarioId: scenario.id,
    category: scenario.category,
    feature: scenario.feature,
    provider,
    status: "error",
    score: 0,
    latencyMs,
    graders: [],
    failures: [`error: ${message}`],
    notes: scenario.notes,
  };
}

export async function runScenario(scenario: EvalScenario, provider: AiNotesProvider): Promise<ScenarioResult> {
  const instrumented = new InstrumentedProvider(provider);
  const start = Date.now();

  try {
    switch (scenario.feature) {
      case "assistant-qa": {
        const intent = answerFromRealData(scenario.input.question, { roleKey: scenario.role ?? "supervisor" });

        if (!intent) {
          const graders = gradeAssistantQa(scenario, {
            refused: true,
            answer: buildRefusalText(),
            deterministicAnswer: "",
            facts: null,
            intentLabel: null,
            citations: [],
          });
          return aggregate(graders, Date.now() - start, scenario, provider.id);
        }

        let answer = intent.deterministicAnswer;
        let tokens: { input: number; output: number } | undefined;
        let estimatedCostUsd: number | undefined;
        let model: string | undefined;
        try {
          const call = await instrumented.answerOperationalQuestion({
            question: scenario.input.question,
            intentLabel: intent.intentLabel,
            deterministicAnswer: intent.deterministicAnswer,
            facts: intent.facts,
          });
          answer = call.value;
          tokens = call.tokens;
          estimatedCostUsd = call.estimatedCostUsd;
          model = call.model;
        } catch {
          // Mirrors lib/actions/assistant-chat.ts's own fallback: if the AI
          // phrasing layer fails, fall back to the already-correct
          // deterministic answer rather than surfacing an error.
        }

        const graders = gradeAssistantQa(scenario, {
          refused: false,
          answer,
          deterministicAnswer: intent.deterministicAnswer,
          facts: intent.facts,
          intentLabel: intent.intentLabel,
          citations: intent.citations,
        });
        return aggregate(graders, Date.now() - start, scenario, provider.id, { model, tokens, estimatedCostUsd });
      }

      case "inspection-notes-draft": {
        const call = await instrumented.draftInspectionItems(scenario.input);
        const graders = gradeInspectionDraft(scenario, { items: call.value });
        return aggregate(graders, Date.now() - start, scenario, provider.id, {
          model: call.model,
          tokens: call.tokens,
          estimatedCostUsd: call.estimatedCostUsd,
        });
      }

      case "issue-task-suggestion": {
        const call = await instrumented.suggestIssueTask(scenario.input);
        const graders = gradeIssueSuggestion(scenario, { suggestion: call.value });
        return aggregate(graders, Date.now() - start, scenario, provider.id, {
          model: call.model,
          tokens: call.tokens,
          estimatedCostUsd: call.estimatedCostUsd,
        });
      }

      case "redaction": {
        const output = redactLikelyNames(scenario.input.text, new Set(scenario.input.knownWords ?? []));
        const graders = gradeRedaction(scenario, { output });
        return aggregate(graders, Date.now() - start, scenario, "n/a");
      }

      case "permission-gate": {
        const permissions = getRolePermissions(scenario.role);
        const actual = permissions ? permissions[scenario.input.action] : null;
        const graders = gradePermissionGate(scenario, { actual });
        return aggregate(graders, Date.now() - start, scenario, "n/a");
      }

      default: {
        const exhaustiveCheck: never = scenario;
        throw new Error(`Unhandled scenario feature: ${JSON.stringify(exhaustiveCheck)}`);
      }
    }
  } catch (error) {
    return errorResult(scenario, provider.id, Date.now() - start, error);
  }
}
