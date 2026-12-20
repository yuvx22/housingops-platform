import { AnthropicNotesProvider } from "./anthropicProvider";
import { LocalDeterministicProvider } from "./localProvider";
import type { AiNotesProvider } from "./types";

// This module must only ever be imported from server-only code (server
// actions, route handlers) — never from a "use client" component — so the
// optional @anthropic-ai/sdk dependency and any API key never reach the
// client bundle.
let cachedProvider: AiNotesProvider | undefined;

export function getAiNotesProvider(): AiNotesProvider {
  if (!cachedProvider) {
    cachedProvider = process.env.ANTHROPIC_API_KEY
      ? new AnthropicNotesProvider()
      : new LocalDeterministicProvider();
  }

  return cachedProvider;
}

export type {
  AiDraftRequestInput,
  AiIssueTaskSuggestion,
  AiIssueTaskSuggestionInput,
  AiNotesProvider,
  AiProviderId,
  AiRawDraftItem,
  ChatAnswerInput,
  ChatCitation,
  ChatSuggestedAction,
  InspectionExceptionSummaryInput,
} from "./types";
