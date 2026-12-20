"use server";

import { getAiNotesProvider, type AiProviderId, type ChatCitation, type ChatSuggestedAction } from "@/lib/ai";
import { createRateLimiter } from "@/lib/ai/rateLimiter";
import { SUPPORTED_QUESTIONS } from "@/lib/assistant/exampleQuestions";
import { answerFromRealData } from "@/lib/assistant/groundedAnswers";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getActiveRepository } from "@/lib/environment/resolve";

const MAX_QUESTION_LENGTH = 500;
const isRateLimited = createRateLimiter(60_000, 10);

const REFUSAL_TEXT = `I don't have a way to answer that from real queryable data yet. Try one of these instead: ${SUPPORTED_QUESTIONS.join(" / ")}`;

export type AskAssistantResult =
  | { error: string }
  | {
      success: true;
      provider: AiProviderId;
      answer: string;
      citations: ChatCitation[];
      suggestedActions: ChatSuggestedAction[];
      refused: boolean;
    };

// This action never writes to the database — it only reads through the
// same real, DB-backed query functions the rest of the app uses (see
// lib/assistant/groundedAnswers.ts), and returns links back to the real
// pages/actions rather than performing anything itself.
export async function askOperationsAssistant(question: string): Promise<AskAssistantResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to use the operations assistant." };
  }

  if (!getRolePermissions(user.roleKey)?.canAccessAdministration) {
    return { error: `${user.roleLabel} accounts cannot use the operations assistant.` };
  }

  if (isRateLimited(user.id)) {
    return { error: "Too many questions in a short time. Wait a moment and try again." };
  }

  const trimmed = question.trim();
  if (!trimmed) {
    return { error: "Ask a question first." };
  }
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    return { error: `Questions are limited to ${MAX_QUESTION_LENGTH} characters — try asking something more specific.` };
  }

  const provider = getAiNotesProvider();
  const repository = await getActiveRepository();
  const environment = repository.descriptor.capabilities.assistantFullDomain
    ? undefined
    : {
        displayName: repository.descriptor.displayName,
        assistantFullDomain: false,
        organizationSummary: repository.getOrganizationSummary(),
      };
  const intent = answerFromRealData(trimmed, { roleKey: user.roleKey, environment });

  if (!intent) {
    return {
      success: true,
      provider: provider.id,
      answer: REFUSAL_TEXT,
      citations: [],
      suggestedActions: [],
      refused: true,
    };
  }

  let answer = intent.deterministicAnswer;
  try {
    answer = await provider.answerOperationalQuestion({
      question: trimmed,
      intentLabel: intent.intentLabel,
      deterministicAnswer: intent.deterministicAnswer,
      facts: intent.facts,
    });
  } catch (error) {
    console.error("Operations assistant phrasing failed, using deterministic answer:", error);
  }

  return {
    success: true,
    provider: provider.id,
    answer,
    citations: intent.citations,
    suggestedActions: intent.suggestedActions ?? [],
    refused: false,
  };
}
