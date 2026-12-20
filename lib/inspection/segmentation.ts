import type { InspectionIssueCategory, InspectionItemStatus, InspectionPriority } from "@/data/inspections";

import {
  detectReferencedRetraction,
  detectSpaceReassignment,
  detectStatusChange,
  isRetractionClause,
  type SpaceReassignment,
  type StatusChange,
} from "./corrections";
import { resolveCorrectionTarget } from "./correctionTargeting";
import { extractClause } from "./extraction";
import { findGenericSynonymMatch, findSpecificSpaceMatches } from "./spaceReference";
import { SPACE_SYNONYM_RULES } from "./vocabulary";

// Multi-space dictation segmentation + extraction engine (Sprint 21, Section
// 4 of the work order). Replaces the Cycle 18/Sprint 19-20 approach of
// independently classifying every clause in isolation -- the actual bug
// behind the founder's live multi-space misattribution finding wasn't the
// per-clause keyword tables (lib/inspection/extraction.ts), it was that
// clauses with no explicit space keyword had no notion of "what space are we
// currently talking about", so they either got dropped or silently
// misattributed. This engine tracks a running "current space" context as it
// walks the dictation, exactly the way a human reading the transcript would.

export type RawFinding = {
  space: string;
  status: InspectionItemStatus;
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

export type SegmentationResult = {
  findings: RawFinding[];
  // Clauses that could not be attributed to any known space (no explicit
  // mention and no established current-space context yet) -- surfaced to
  // the RA for human review rather than silently discarded or guessed.
  unresolvedClauses: string[];
  // Human-readable log of correction/backtracking operations applied,
  // for the review UI (Section 11: human confirmation).
  correctionsApplied: string[];
  // Corrections whose target couldn't be resolved with enough confidence
  // (wrong/no space reference, no confident content match, or an ambiguous
  // tie) -- surfaced for human review rather than silently guessed. A
  // wrong correction is worse than an unresolved one (see
  // correctionTargeting.ts).
  unresolvedCorrections: string[];
};

function splitOnPunctuation(notes: string): string[] {
  return notes
    .split(/(?<=[.;!])\s+|\n+/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

const SHARED_SPACE_PATTERN = /\bshared\s+(bathroom|kitchen|living room)\b/i;

// A clause that, taken as a WHOLE, is itself a correction/backtracking
// instruction (immediate or referenced) or a descriptive "shared X between
// A and B" reference. Used to stop other clause-splitting passes
// (space-mention splitting, contrastive-conjunction splitting) from
// breaking such a clause apart -- the correction/corrections.ts parsers
// need the full, intact clause to match their patterns.
//
// Deliberately uses a POSITIONAL check (does a correction marker appear at
// or near the very start of the clause?) rather than `isRetractionClause`'s
// broad "does this cue appear ANYWHERE in the clause" check -- the latter
// wrongly treated an entire run-on utterance as "already a correction" the
// moment it contained a trailing "actually never mind" anywhere, which
// suppressed splitting off the real finding that preceded it AND the real
// finding that followed it (see splitOnCorrectionMarkers below, which
// exists specifically to split those apart).
function isWholeClauseSpecialCased(sentence: string, availableSpaces: string[]): boolean {
  if (SHARED_SPACE_PATTERN.test(sentence)) return true;
  if (detectReferencedRetraction(sentence) || detectStatusChange(sentence, availableSpaces) || detectSpaceReassignment(sentence, availableSpaces)) {
    return true;
  }
  const match = sentence.match(CORRECTION_MARKER_PATTERN);
  return match !== null && match.index === 0;
}

// Realistic browser speech-to-text often produces long run-on text with no
// sentence punctuation at all (Section 13: "difficult sentence boundaries",
// "common transcription imperfections"). Punctuation-only splitting would
// collapse a multi-space run-on into one giant clause and attribute
// everything to whichever space is matched first. This splits a
// punctuation-delimited chunk further at each additional explicit space-name
// mention it contains, so "kitchen has a broken cabinet bedroom a is good"
// still yields separate Kitchen and Bedroom A clauses even with zero
// punctuation between them.
function splitOnRepeatedSpaceMentions(sentence: string, availableSpaces: string[]): string[] {
  if (availableSpaces.length === 0) return [sentence];
  if (isWholeClauseSpecialCased(sentence, availableSpaces)) return [sentence];

  // Uses the SAME canonical matcher the final resolver calls (see
  // resolveExplicitSpace below) -- exact names, spoken numbers, ordinals,
  // and explicit-but-invalid instances all count as a specific-space
  // mention for boundary purposes. Generic fixture synonyms ("sink",
  // "toilet") deliberately do NOT count as boundaries here (see
  // findGenericSynonymMatch's own doc comment) -- a common word appearing
  // incidentally mid-sentence shouldn't itself force a clause split.
  const matchStarts = findSpecificSpaceMatches(sentence, availableSpaces).map((match) => match.index);

  // Only the *second and later* mentions mark a new clause boundary — the
  // first mention stays attached to any preamble before it (e.g. "okay
  // living room looks fine").
  const boundaries = [0, ...matchStarts.slice(1), sentence.length];
  if (boundaries.length <= 2) return [sentence];

  const clauses: string[] = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const clause = sentence.slice(boundaries[i], boundaries[i + 1]).trim();
    if (clause) clauses.push(clause);
  }
  return clauses;
}

// A correction/backtracking cue ("actually", "never mind", "scratch that",
// "no wait", ...) embedded MID-clause, in punctuation-free or run-on
// speech, must not swallow the real observation that precedes it into the
// correction itself -- "kitchen sink leaking actually never mind" is a real
// Kitchen finding followed by its own retraction, not one giant retraction
// clause. Splits the clause at the position of the first correction cue,
// UNLESS the cue is already at the very start (meaning the whole clause IS
// the correction, nothing to split off) -- Section 13's "correction
// markers" as a segmentation boundary, alongside space transitions and
// punctuation.
const CORRECTION_MARKER_PATTERN =
  /\b(?:scratch that|ignore that|disregard that|never ?mind|no wait|that'?s not right|that'?s incorrect|that'?s wrong|actually|wait|change (?:that|it|the))\b/i;

function splitOnCorrectionMarkers(sentence: string, availableSpaces: string[]): string[] {
  if (isWholeClauseSpecialCased(sentence, availableSpaces)) return [sentence];

  const match = sentence.match(CORRECTION_MARKER_PATTERN);
  if (!match || match.index === undefined || match.index === 0) return [sentence];

  const before = sentence.slice(0, match.index).trim();
  const after = sentence.slice(match.index).trim();
  if (!before || !after) return [sentence];
  return [before, after];
}

// Generalized contrastive-conjunction clause splitting (Section 2 of the
// generalization-hardening work order): "Bathroom looks fine, but the
// toilet keeps running" must not let the leading positive clause mask the
// real failure that follows a contrasting conjunction. A trailing discourse
// use of "though" ("...is broken though.") has no real second clause after
// it, so a minimum word-count guard on both sides avoids manufacturing an
// empty/trivial second finding from that common sentence-final usage.
const CONTRASTIVE_CONJUNCTION_PATTERN = /\b(?:but|though|however|except|although)\b/i;

function splitOnContrastiveConjunctions(sentence: string, availableSpaces: string[]): string[] {
  if (isWholeClauseSpecialCased(sentence, availableSpaces)) return [sentence];

  const match = sentence.match(CONTRASTIVE_CONJUNCTION_PATTERN);
  if (!match || match.index === undefined) return [sentence];

  const before = sentence.slice(0, match.index).trim();
  const after = sentence.slice(match.index + match[0].length).trim();
  const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;
  if (wordCount(before) < 2 || wordCount(after) < 2) return [sentence];

  return [before, after];
}

function splitIntoClauses(notes: string, availableSpaces: string[]): string[] {
  return splitOnPunctuation(notes)
    .flatMap((sentence) => splitOnRepeatedSpaceMentions(sentence, availableSpaces))
    .flatMap((sentence) => splitOnCorrectionMarkers(sentence, availableSpaces))
    .flatMap((sentence) => splitOnContrastiveConjunctions(sentence, availableSpaces));
}

type SpaceResolution = { type: "resolved"; space: string } | { type: "invalid" } | { type: "none" };

// A space name mentioned only as part of a relational/positional qualifier
// ("the room NEXT TO the kitchen", "NEAR the bathroom") describes a
// *different*, unnamed space -- it must not count as a direct mention of
// the space named in the qualifier. Post-Sprint-21-holdout fix (H-15): "The
// room next to the kitchen has a broken light fixture" was previously
// misattributed to Kitchen itself.
const RELATIONAL_QUALIFIER_PATTERN = /\b(?:next to|near|beside|across from)\s+the\s+\w+\b/gi;

function maskRelationalQualifiers(lower: string): string {
  return lower.replace(RELATIONAL_QUALIFIER_PATTERN, (match) => " ".repeat(match.length));
}

// Both this function and splitOnRepeatedSpaceMentions above call the same
// canonical spaceReference.ts matchers -- a specific space reference (exact
// name, spoken number, ordinal, or an explicit-but-invalid instance) can no
// longer resolve differently, or disappear entirely, depending on which of
// the two callers is asking.
function resolveExplicitSpace(clause: string, availableSpaces: string[]): SpaceResolution {
  const lower = maskRelationalQualifiers(clause.toLowerCase());

  // Descriptive "shared X between A and B" references are a stronger signal
  // than the individual space names they happen to mention (e.g. "the
  // shared bathroom between Bedroom C and Bedroom D" is about the bathroom,
  // not Bedroom C) -- resolve these before generic direct-name matching so
  // the incidental bedroom mentions don't win.
  if (SHARED_SPACE_PATTERN.test(lower)) {
    const sharedRule = SPACE_SYNONYM_RULES.find((rule) => rule.pattern.source.includes("shared"));
    const resolved = sharedRule?.resolve(availableSpaces);
    if (resolved) return { type: "resolved", space: resolved };
  }

  const specificMatches = findSpecificSpaceMatches(lower, availableSpaces);
  if (specificMatches.length > 0) {
    const first = specificMatches[0];
    // A specific letter/number was named but didn't match a real space --
    // a deliberate, structurally-invalid reference, not an absence of one.
    // Must not fall through to the generic same-category fallback below,
    // which would otherwise guess an unrelated real space (Section 9: "the
    // AI cannot silently invent Bedroom F").
    return first.space ? { type: "resolved", space: first.space } : { type: "invalid" };
  }

  // Generic keyword/synonym fallback (kitchen fixtures, bathroom fixtures,
  // bedroom/closet, living room/lounge). Only resolves when unambiguous --
  // a bare "bedroom"/"bathroom" mention on a unit with multiple
  // lettered/numbered instances of that space stays unresolved rather than
  // guessing the first one.
  const synonymMatch = findGenericSynonymMatch(lower, availableSpaces);
  if (synonymMatch) return { type: "resolved", space: synonymMatch };

  return { type: "none" };
}

function describeUnresolvedReason(reason: string): string {
  switch (reason) {
    case "no-target-space-match":
      return "no finding exists for the referenced space";
    case "no-confident-match":
      return "no prior finding matched with enough confidence";
    case "ambiguous":
      return "more than one prior finding matched equally well";
    default:
      return "no prior finding to target";
  }
}

function applyStatusChange(findings: RawFinding[], change: StatusChange, clause: string, log: string[], unresolved: string[]): void {
  const resolution = resolveCorrectionTarget(findings, { targetSpace: change.targetSpace, referencePhrase: change.referencePhrase });
  if (resolution.type === "unresolved") {
    unresolved.push(`Status-change correction left unresolved (${describeUnresolvedReason(resolution.reason)}): "${clause}"`);
    return;
  }
  findings[resolution.index].status = change.to;
  log.push(`Changed status of ${findings[resolution.index].space} finding to ${change.to} per correction: "${clause}"`);
}

function applyReassignment(
  findings: RawFinding[],
  reassignment: SpaceReassignment,
  clause: string,
  log: string[],
  unresolved: string[],
): string | undefined {
  const resolution = resolveCorrectionTarget(findings, { referencePhrase: reassignment.referencePhrase });
  if (resolution.type === "unresolved") {
    unresolved.push(`Reassignment correction left unresolved (${describeUnresolvedReason(resolution.reason)}): "${clause}"`);
    return undefined;
  }
  findings[resolution.index].space = reassignment.to;
  log.push(`Reassigned finding to ${reassignment.to} per correction: "${clause}"`);
  return reassignment.to;
}

// `initialSpace`, when provided, seeds the running "current space" context
// before any clause is processed -- this is what lets guided mode (Section
// 5: the RA is explicitly stepping through "Bedroom A -> Window/Blinds")
// and rapid mode (no starting context; space must be inferred from the
// dictation itself) share this exact same function and converge on the same
// structured draft shape, rather than needing two parallel implementations.
export function segmentAndExtract(
  notes: string,
  availableSpaces: string[],
  initialSpace?: string,
): SegmentationResult {
  const clauses = splitIntoClauses(notes, availableSpaces);
  const findings: RawFinding[] = [];
  const unresolvedClauses: string[] = [];
  const correctionsApplied: string[] = [];
  const unresolvedCorrections: string[] = [];

  // Tracks the most recent explicitly-or-inferred space, so a clause with
  // no space keyword of its own (a second sentence about the same room, or
  // a second issue split by a semicolon) still lands in the right place
  // instead of being dropped or misattributed.
  let currentSpace: string | undefined = initialSpace && availableSpaces.includes(initialSpace) ? initialSpace : undefined;

  for (const clause of clauses) {
    // --- Corrections first: a correction clause never produces a new
    // finding of its own; it edits an existing one (the most recent one by
    // default, or a specific earlier one when the clause references it --
    // see correctionTargeting.ts's resolveCorrectionTarget). A correction
    // that can't be resolved with enough confidence is surfaced in
    // `unresolvedCorrections` for human review rather than guessed. ---
    const statusChange = detectStatusChange(clause, availableSpaces);
    if (statusChange) {
      applyStatusChange(findings, statusChange, clause, correctionsApplied, unresolvedCorrections);
      continue;
    }

    const reassignment = detectSpaceReassignment(clause, availableSpaces);
    if (reassignment) {
      const newSpace = applyReassignment(findings, reassignment, clause, correctionsApplied, unresolvedCorrections);
      if (newSpace) currentSpace = newSpace;
      continue;
    }

    const referencedRetraction = detectReferencedRetraction(clause);
    if (referencedRetraction || isRetractionClause(clause)) {
      const resolution = resolveCorrectionTarget(findings, referencedRetraction);
      if (resolution.type === "unresolved") {
        unresolvedCorrections.push(`Retraction left unresolved (${describeUnresolvedReason(resolution.reason)}): "${clause}"`);
      } else {
        correctionsApplied.push(`Retracted finding for ${findings[resolution.index].space} per: "${clause}"`);
        findings.splice(resolution.index, 1);
      }
      continue;
    }

    // --- Normal observation clause ---
    const resolution = resolveExplicitSpace(clause, availableSpaces);
    if (resolution.type === "invalid") {
      // A specific-but-nonexistent space was named (e.g. "Bedroom F") --
      // this must never inherit the current-space context either, since
      // the speaker was explicit about (the wrong) space, not continuing a
      // prior topic.
      unresolvedClauses.push(clause);
      continue;
    }
    const space = resolution.type === "resolved" ? resolution.space : currentSpace;

    if (!space) {
      unresolvedClauses.push(clause);
      continue;
    }

    currentSpace = space;
    const extraction = extractClause(clause);
    findings.push({ space, notes: clause, ...extraction });
  }

  return { findings, unresolvedClauses, correctionsApplied, unresolvedCorrections };
}
