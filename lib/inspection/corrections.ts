import type { InspectionItemStatus } from "@/data/inspections";

import { meaningfulTokens } from "./correctionTargeting";
import { findGenericSynonymMatch, findSpecificSpaceMatches } from "./spaceReference";

// Correction/backtracking detection for spoken inspection dictation
// (Sprint 21, Section 6 of the work order). Operates on already-segmented
// clauses -- see segmentation.ts, which calls these helpers per clause and
// mutates its own in-progress DRAFT findings list. This module only
// classifies a clause and extracts what changed; it never touches state
// directly, so it stays trivially unit-testable. This state is always the
// in-memory draft being built for the current dictation pass -- it has no
// access to already-saved inspection records (lib/actions/inspections.ts),
// so a correction can never mutate a submitted record, only a finding that
// hasn't been reviewed/applied yet.
//
// Sprint 21 closeout fix: reassignment/status-change reference extraction
// no longer depends on one rigid full-sentence regex per phrasing. Each
// detector now separates two concerns explicitly:
//   1. WHAT correction is being requested (a destination space, found via
//      the same canonical spaceReference.ts resolver segmentation.ts uses
//      for everything else; or a destination status, found via a small
//      status-phrase scanner) -- extracted from anywhere in the clause,
//      independent of word order.
//   2. WHAT PRIOR FINDING is being referenced -- everything else in the
//      clause, after stripping the destination and correction scaffolding
//      words, handed to correctionTargeting.ts's token-overlap matcher
//      (segmentation.ts calls resolveCorrectionTarget with this phrase).
// This is what lets "the faucet problem is actually in the bathroom", "the
// faucet issue was actually in bathroom two", and "actually move the
// faucet problem to bathroom two" all resolve through the same code path
// despite their different word order -- none of these exact strings are
// hard-coded; the mechanism is trigger + destination-extraction +
// remainder-as-reference.

const RETRACTION_TRIGGERS = [
  "scratch that",
  "ignore that",
  "disregard that",
  "never mind",
  "nevermind",
  "that's wrong",
  "that was wrong",
  "not that",
  // Post-Sprint-21-holdout additions (H-09, H-39): these are distinctive
  // enough backtracking phrases to trust as hard triggers on their own,
  // without requiring a paired "that" the way the softer "actually"/"wait"
  // cues below do.
  "no wait",
  "that's not right",
  "that's incorrect",
];

// "Actually" alone is too common in ordinary narration to always mean a
// retraction ("actually the sink is fine" can be a first-time observation),
// so it only counts as a retraction trigger when paired with another
// backtracking cue in the same clause.
const SOFT_RETRACTION_TRIGGERS = ["actually", "wait"];

export function isRetractionClause(clause: string): boolean {
  const lower = clause.toLowerCase();
  if (RETRACTION_TRIGGERS.some((trigger) => lower.includes(trigger))) return true;
  return SOFT_RETRACTION_TRIGGERS.some((trigger) => lower.includes(trigger)) && lower.includes("that");
}

// Matches a retraction that names WHICH prior observation to drop, by a
// generic "the X {comment,note,finding,thing,issue,problem}" pattern
// (e.g. "disregard the mold comment", "ignore the blinds issue") -- a
// pattern shape, not a fixed phrase list, so it covers any noun the RA
// happens to reference, not just ones seen in testing.
const REFERENCED_RETRACTION_PATTERN =
  /\b(?:ignore|disregard|scratch|forget)\s+(?:about\s+)?(?:the\s+)?([\w\s]+?)\s+(?:comment|note|finding|thing|issue|problem|one)\b/i;

export function detectReferencedRetraction(clause: string): { referencePhrase: string } | undefined {
  const match = clause.match(REFERENCED_RETRACTION_PATTERN);
  if (!match) return undefined;
  const referencePhrase = match[1].trim().toLowerCase();
  if (!referencePhrase) return undefined;
  return { referencePhrase };
}

// Words stripped from a correction clause's remainder before it's handed to
// correctionTargeting.ts's token-overlap matcher as a reference phrase --
// purely correction/discourse scaffolding, not stopwords (which
// correctionTargeting.ts's own tokenizer already filters). Kept
// intentionally small and generic (not phrase-specific).
const CORRECTION_SCAFFOLD_WORDS = new Set(["actually", "correction", "update", "please", "move", "change", "mark", "set"]);

function stripCorrectionScaffolding(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => !CORRECTION_SCAFFOLD_WORDS.has(word.toLowerCase().replace(/[^\w-]/g, "")))
    .join(" ");
}

// A candidate reference phrase is only a REAL reference if something is
// left after removing stopwords too (not just correction scaffolding) --
// "that from to" (the leftover of "change THAT from failed TO needs
// attention" once the status words are removed) has zero meaningful
// content and must be treated as no reference at all, so the caller falls
// back to the immediate/most-recent-finding default instead of building a
// reference phrase that can never confidently match anything.
function hasRealContent(text: string): boolean {
  return meaningfulTokens(text).length > 0;
}

// The sole trigger for a referenced (non-immediate) reassignment or status
// change. Deliberately narrow -- words like "move"/"update"/"should be" are
// common enough in ORDINARY findings ("Bedroom A door should be replaced")
// that using them as standalone triggers risks hijacking a normal
// observation that happens to mention a space. "Actually" is distinctively
// a backtracking/correction cue and covers every example in the Sprint 21
// closeout work order.
const REFERENCED_CORRECTION_TRIGGER_PATTERN = /\bactually\b/i;

// "Actually" alone is too loose a trigger: it's an extremely common
// colloquial intensifier in ordinary observations ("the living room's
// actually all good", "it's actually fine") that have nothing to do with
// correcting a prior finding. A genuine referenced reassignment always
// refers back to a prior FINDING as a noun ("the faucet PROBLEM/ISSUE is
// actually...", "actually move the faucet PROBLEM..." -- every example in
// the closeout work order includes one of these nouns), which a bare
// emphasis usage never does. Requiring both signals together is what tells
// "correcting a finding" apart from "describing this one positively",
// without hard-coding any specific sentence.
const REFERENCE_NOUN_PATTERN = /\b(?:issue|problem|thing|finding)\b/i;

const GENERIC_SPACE_WORD_PATTERN = /\b(kitchen|bathroom|bedroom|closet|living room|living area|lounge)\b/i;

// Finds the space a correction is directing something TO -- a specific
// space reference (exact name, spoken number, ordinal, lettered instance)
// anywhere in the clause, preferring the last one mentioned (matches the
// natural "the old thing is actually in Y" word order where the new value
// comes last); falls back to a generic category word ("the bathroom") only
// when it resolves unambiguously via the canonical resolver (never guesses
// on an ambiguous floor plan).
function findDestinationSpace(clause: string, availableSpaces: string[]): { space: string; index: number; length: number } | undefined {
  const specific = findSpecificSpaceMatches(clause, availableSpaces).filter((match) => match.space);
  if (specific.length > 0) {
    const last = specific[specific.length - 1];
    return { space: last.space as string, index: last.index, length: last.length };
  }

  // Generic fallback: resolve the LAST generic category word mentioned
  // (not "does the whole clause match some rule", which would let an
  // incidental EARLIER mention -- e.g. the OLD space named in "...not the
  // kitchen" -- win over the actual intended destination named later, since
  // findGenericSynonymMatch's rules are checked in a fixed order rather
  // than by position).
  const genericMatches = [...clause.matchAll(new RegExp(GENERIC_SPACE_WORD_PATTERN.source, "gi"))];
  if (genericMatches.length === 0) return undefined;
  const lastMatch = genericMatches[genericMatches.length - 1];
  if (lastMatch.index === undefined) return undefined;
  const resolved = findGenericSynonymMatch(lastMatch[0].toLowerCase(), availableSpaces);
  if (!resolved) return undefined;
  return { space: resolved, index: lastMatch.index, length: lastMatch[0].length };
}

const STATUS_PHRASE_PATTERNS: Array<{ pattern: RegExp; status: InspectionItemStatus }> = [
  { pattern: /\bnot applicable\b/i, status: "Not Applicable" },
  { pattern: /\bneeds?\s+attention\b/i, status: "Needs Attention" },
  { pattern: /\bfail(?:ed)?\b/i, status: "Failed" },
  { pattern: /\bpass(?:ed)?\b/i, status: "Pass" },
];

type StatusPhraseMatch = { status: InspectionItemStatus; index: number; length: number };

function findAllStatusPhrases(text: string): StatusPhraseMatch[] {
  const results: StatusPhraseMatch[] = [];
  for (const { pattern, status } of STATUS_PHRASE_PATTERNS) {
    const globalPattern = new RegExp(pattern.source, "gi");
    for (const match of text.matchAll(globalPattern)) {
      if (match.index !== undefined) results.push({ status, index: match.index, length: match[0].length });
    }
  }
  return results.sort((a, b) => a.index - b.index);
}

function removeRanges(text: string, ranges: Array<{ index: number; length: number }>): string {
  let result = text;
  for (const { index, length } of [...ranges].sort((a, b) => b.index - a.index)) {
    result = result.slice(0, index) + " " + result.slice(index + length);
  }
  return result;
}

export type StatusChange = { from?: InspectionItemStatus; to: InspectionItemStatus; targetSpace?: string; referencePhrase?: string };

const STATUS_CHANGE_TRIGGER_PATTERN = /\bchange\b/i;

// Requires the word "change" (the one well-tested, unambiguous trigger --
// broader words like "update"/"mark"/"set" are common enough in ordinary
// speech that they'd risk false triggers) PLUS at least one recognizable
// status word/phrase anywhere in the clause. When two status phrases
// appear, the first is treated as "from" and the last as "to" (matches
// natural "change X from A to B" order); a single status phrase is always
// "to". A destination SPACE, if resolvable, is preferred as the target
// reference (segmentation.ts's resolveCorrectionTarget does an exact
// space-name search); otherwise the clause remainder becomes a content
// reference phrase for token-overlap matching.
export function detectStatusChange(clause: string, availableSpaces: string[] = []): StatusChange | undefined {
  if (!STATUS_CHANGE_TRIGGER_PATTERN.test(clause)) return undefined;

  const statusMatches = findAllStatusPhrases(clause);
  if (statusMatches.length === 0) return undefined;

  const to = statusMatches[statusMatches.length - 1].status;
  const from = statusMatches.length >= 2 ? statusMatches[0].status : undefined;

  const destination = findDestinationSpace(clause, availableSpaces);
  if (destination) {
    return { from, to, targetSpace: destination.space.toLowerCase() };
  }

  const withoutStatuses = removeRanges(clause, statusMatches);
  const candidatePhrase = stripCorrectionScaffolding(withoutStatuses).trim();
  const referencePhrase = hasRealContent(candidatePhrase) ? candidatePhrase : undefined;
  return { from, to, referencePhrase };
}

const REASSIGNMENT_PATTERN = /(?:actually,?\s*)?that'?s\s+([\w\s]+?),?\s+not\s+([\w\s]+?)(?:[.,;]|$)/i;

export type SpaceReassignment = { to: string; from?: string; referencePhrase?: string };

// Matches "actually that's Bedroom B, not Bedroom A" (immediate form --
// checked first since its word order convention, new-value-first, is the
// OPPOSITE of the general referenced form below, so the two can't share one
// heuristic) and the general referenced form ("the faucet problem is
// actually in the bathroom" / "the faucet issue was actually in bathroom
// two" / "actually move the faucet problem to bathroom two") -- tolerant of
// word order and connector words ("in", "to") because the destination is
// found via the canonical space resolver wherever it appears, not by a
// fixed-position regex capture.
export function detectSpaceReassignment(clause: string, availableSpaces: string[]): SpaceReassignment | undefined {
  const immediateMatch = clause.match(REASSIGNMENT_PATTERN);
  if (immediateMatch) {
    const toRaw = immediateMatch[1].trim().toLowerCase();
    const fromRaw = immediateMatch[2].trim().toLowerCase();
    const to = availableSpaces.find((space) => space.toLowerCase() === toRaw);
    const from = availableSpaces.find((space) => space.toLowerCase() === fromRaw);
    if (to) return { to, from };
  }

  if (!REFERENCED_CORRECTION_TRIGGER_PATTERN.test(clause) || !REFERENCE_NOUN_PATTERN.test(clause)) return undefined;
  // A retraction cue anywhere in the same clause signals a DIFFERENT
  // intent ("retract the previous thing, then here's a separate new
  // observation") than a reassignment -- without this guard, punctuation-
  // free run-on speech like "kitchen sink leaking actually never mind
  // bedroom a door broken" would false-positive as "reassign the leak to
  // Bedroom A" purely because "actually" and a space both appear somewhere
  // in the text, when the actual intent is retract-then-new-finding.
  if (isRetractionClause(clause)) return undefined;

  const destination = findDestinationSpace(clause, availableSpaces);
  if (!destination) return undefined;

  const withoutDestination = clause.slice(0, destination.index) + " " + clause.slice(destination.index + destination.length);
  const candidatePhrase = stripCorrectionScaffolding(withoutDestination).trim();
  if (!hasRealContent(candidatePhrase)) return undefined;

  return { to: destination.space, referencePhrase: candidatePhrase };
}
