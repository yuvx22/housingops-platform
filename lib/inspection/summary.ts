import { redactLikelyNames } from "@/lib/ai/redact";

// Post-submission inspection report (Sprint 24, Section 16/17). The
// deterministic summary built here is the "phrasing layer, never fact
// source" reference every AiNotesProvider.summarizeInspectionExceptions
// implementation is handed -- see lib/ai/types.ts. It is also what gets
// shown when there is no AI provider configured, when the AI call fails,
// or when the AI's rephrasing fails validate() below: a real, complete
// report is always available with zero external dependency.
//
// Deliberately only carries spaceName/itemLabel/note (not the stable
// spaceId/itemId from lib/inspection/exceptionDraft.ts's
// ExceptionSummaryEntry) -- summarization is display-only and never needs
// to look anything back up by id.
export type InspectionSummaryException = { spaceName: string; itemLabel: string; note: string };

export type InspectionSummaryContext = {
  unitIdentifier: string;
  buildingName: string;
  inspectionType: string;
  exceptions: InspectionSummaryException[];
};

export function buildDeterministicInspectionSummary(context: InspectionSummaryContext): string {
  if (context.exceptions.length === 0) {
    return "No exceptions found.";
  }

  const count = context.exceptions.length;
  const lines = context.exceptions.map(
    (entry) => `${entry.spaceName} — ${entry.itemLabel}${entry.note ? `: ${entry.note}` : " (no note provided)"}`,
  );

  return `${count} exception${count === 1 ? "" : "s"} found in ${context.unitIdentifier}. ${lines.join("; ")}.`;
}

// Words that are either always-safe generic vocabulary or common
// sentence-structure words that would otherwise false-positive as
// "unrecognized proper nouns" below. Deliberately mirrors the tradeoff
// documented in lib/ai/redact.ts: this stays a conservative, imperfect
// heuristic that would rather reject a good AI summary (falling back to the
// deterministic one, a safe outcome) than let a hallucinated space or item
// name through (an unsafe one).
const GENERIC_ALLOWED_WORDS = new Set([
  "i", "ai", "ra", "no", "the", "a", "an", "this", "that", "these", "those",
  "it", "in", "on", "at", "for", "with", "every", "each", "one", "two",
  "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "bathroom", "bedroom", "kitchen", "living", "room", "unit", "found",
  "reviewed", "none", "issue", "issues", "exception", "exceptions",
]);

export type SummaryValidationResult = { valid: true } | { valid: false; reason: string };

// redactLikelyNames (lib/ai/redact.ts) works token-by-token, so a legitimate
// multi-word Blueprint terminology phrase like "Bed Space A" only survives
// its Signal 2 (single-word vocabulary match) if EVERY individual word in
// it is supplied as a known word -- "bed space" as a whole phrase isn't
// enough, and there's no way to predict a Blueprint's chosen terminology in
// advance (Section 10: never assume any specific rename). So the known-word
// set handed to redactLikelyNames here is built from the actual words in
// THIS inspection's real unit/building/space/item names, not a fixed list.
function buildKnownWordsFromContext(context: InspectionSummaryContext): Set<string> {
  const words = new Set(GENERIC_ALLOWED_WORDS);
  const sources = [
    context.unitIdentifier,
    context.buildingName,
    context.inspectionType,
    ...context.exceptions.flatMap((entry) => [entry.spaceName, entry.itemLabel]),
  ];
  for (const source of sources) {
    for (const word of source.split(/\s+/)) {
      const bare = word.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      if (bare) words.add(bare);
    }
  }
  return words;
}

// Guards an AI-phrased summary against the failure modes an ungrounded
// rephrasing could introduce (Section 17): no invented space/item, no
// unsupported issue count, no reintroduced PII. On any failure the caller
// falls back to the deterministic summary rather than trusting the
// model's prose. Raw per-item notes are never touched by this function or
// by summarization at all — they're already durably saved by saveInspection
// before a summary is ever requested (see lib/actions/inspection-summary.ts),
// so "disappearance of original raw notes" is a structural, not textual,
// guarantee.
export function validateInspectionSummary(summary: string, context: InspectionSummaryContext): SummaryValidationResult {
  const trimmed = summary.trim();
  if (!trimmed) return { valid: false, reason: "Summary was empty." };

  const knownWords = buildKnownWordsFromContext(context);
  if (redactLikelyNames(trimmed, knownWords) !== trimmed) {
    return { valid: false, reason: "Summary may reintroduce a redacted name." };
  }

  for (const match of trimmed.matchAll(/(\d+)\s+(issues?|exceptions?)/gi)) {
    if (Number(match[1]) !== context.exceptions.length) {
      return { valid: false, reason: "Summary states an issue count that doesn't match the recorded exceptions." };
    }
  }

  const allowedCorpus = [
    context.unitIdentifier,
    context.buildingName,
    context.inspectionType,
    ...context.exceptions.flatMap((entry) => [entry.spaceName, entry.itemLabel]),
  ]
    .join(" ")
    .toLowerCase();

  // Includes an optional trailing number ("Bathroom 3") so a numbered
  // space category is checked as a whole compound name, not just its bare
  // category word -- otherwise "bathroom"/"bedroom" being generically
  // allowed below would let a hallucinated instance number slip through
  // (e.g. inventing "Bathroom 3" when only "Bathroom 1" is real).
  const properNounPhrases = trimmed.match(/\b[A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]*)*(?:\s+\d+)?\b/g) ?? [];
  let searchFrom = 0;
  for (const phrase of properNounPhrases) {
    const phraseIndex = trimmed.indexOf(phrase, searchFrom);
    searchFrom = phraseIndex + phrase.length;

    // Ordinary sentence-leading capitalization alone isn't a reliable
    // hallucination signal (same principle as redact.ts's Signal 5) -- only
    // scrutinize capitalized phrases that appear mid-sentence.
    const isSentenceStart = phraseIndex === 0 || /[.!?]\s*$/.test(trimmed.slice(0, phraseIndex));
    if (isSentenceStart) continue;

    const lower = phrase.toLowerCase();
    if (GENERIC_ALLOWED_WORDS.has(lower)) continue;
    if (!allowedCorpus.includes(lower)) {
      return { valid: false, reason: `Summary references an unrecognized name: "${phrase}".` };
    }
  }

  return { valid: true };
}
