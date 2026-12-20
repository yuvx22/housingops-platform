import type { RoleKey } from "@/db/schema";

import { answerQuestion } from "./knowledge/planner";
import type { KnowledgeContext } from "./knowledge/types";
import type { ChatCitation, ChatSuggestedAction } from "@/lib/ai";

// Thin, stable entry point over the Canonical Operational Knowledge Layer
// (./knowledge/) -- kept at this exact import path and return shape so
// lib/actions/assistant-chat.ts (the Assistant's one real caller) and the
// Cycle 18 eval harness (evals/ai/runner.ts) don't need to know the
// knowledge layer exists. Before Sprint 19/20 this file contained four
// hard-coded question intents directly; see docs/ai/OPERATIONAL_KNOWLEDGE_LAYER.md
// for why that ceiling was replaced and what the new architecture looks like.

export type ChatIntentResult = {
  intentLabel: string;
  deterministicAnswer: string;
  facts: unknown;
  citations: ChatCitation[];
  suggestedActions?: ChatSuggestedAction[];
};

export function answerFromRealData(
  question: string,
  ctx: { roleKey: RoleKey; environment?: KnowledgeContext["environment"] },
): ChatIntentResult | null {
  return answerQuestion(question, ctx);
}
