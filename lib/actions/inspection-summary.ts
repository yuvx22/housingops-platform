"use server";

import { getAiNotesProvider, type AiProviderId } from "@/lib/ai";
import { createRateLimiter } from "@/lib/ai/rateLimiter";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { buildDeterministicInspectionSummary, validateInspectionSummary } from "@/lib/inspection/summary";

export type SummarizeInspectionInput = {
  unitIdentifier: string;
  buildingName: string;
  inspectionType: string;
  exceptions: { spaceName: string; itemLabel: string; note: string }[];
};

export type SummarizeInspectionResult =
  | { error: string }
  | { success: true; summary: string; provider: AiProviderId; usedFallback: boolean };

const MAX_EXCEPTIONS = 100;
const isRateLimited = createRateLimiter(60_000, 10);

// Called AFTER saveInspection has already persisted the inspection (see
// NewInspectionForm's submitInspection) -- generating a summary is purely
// additive reporting over an already-saved record, so a failure here (rate
// limit, provider error, validation rejection) can never prevent the
// inspection itself from being saved, and never touches the saved item rows
// or their notes (Section 16/17).
export async function summarizeInspection(input: SummarizeInspectionInput): Promise<SummarizeInspectionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to generate an inspection summary." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot generate inspection summaries.` };
  }

  if (isRateLimited(user.id)) {
    return { error: "Too many summary requests in a short time. The inspection itself was already saved." };
  }

  const context = {
    unitIdentifier: input.unitIdentifier,
    buildingName: input.buildingName,
    inspectionType: input.inspectionType,
    exceptions: Array.isArray(input.exceptions) ? input.exceptions.slice(0, MAX_EXCEPTIONS) : [],
  };

  const deterministicSummary = buildDeterministicInspectionSummary(context);

  // Zero-issue inspections never need an AI round trip -- "No exceptions
  // found." already is the summary, keeping Section 15's fast path fast.
  // Reported as "local-deterministic" regardless of which provider is
  // configured, since no provider call was actually made.
  if (context.exceptions.length === 0) {
    return { success: true, summary: deterministicSummary, provider: "local-deterministic", usedFallback: false };
  }

  const provider = getAiNotesProvider();

  try {
    const phrased = await provider.summarizeInspectionExceptions({ ...context, deterministicSummary });
    const validation = validateInspectionSummary(phrased, context);
    if (!validation.valid) {
      console.warn("AI inspection summary failed validation, using deterministic fallback:", validation.reason);
      return { success: true, summary: deterministicSummary, provider: provider.id, usedFallback: true };
    }
    return { success: true, summary: phrased, provider: provider.id, usedFallback: false };
  } catch (error) {
    console.error("AI inspection summary generation failed, using deterministic fallback:", error);
    return { success: true, summary: deterministicSummary, provider: provider.id, usedFallback: true };
  }
}
