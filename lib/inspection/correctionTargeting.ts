import type { RawFinding } from "./segmentation";

// Safe, content-addressable correction targeting (Sprint 21,
// generalization-hardening pass, item 2). Replaces naive substring-only
// reference matching, which failed whenever a correction's wording didn't
// appear VERBATIM in the original finding's notes ("the door scratch note"
// vs. a finding that actually said "door is scratched") -- and, worse, on
// a failed match it silently fell back to editing whatever finding was
// most recently added, which could be a completely unrelated space.
//
// Critical safety rule (explicit founder requirement): if no prior finding
// matches a delayed correction with enough confidence, this produces NO
// target (-1) rather than guessing the most recent one. A wrong correction
// silently corrupts a draft finding the RA never meant to touch; an
// unresolved correction is safely surfaced for human review instead. This
// only ever searches the in-memory DRAFT findings array being built for the
// current dictation pass (see segmentation.ts) -- it has no path to an
// already-submitted inspection record, so nothing here can mutate a
// submitted record regardless of match confidence.

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "was", "were", "are", "that", "this", "it", "its",
  "in", "on", "of", "to", "and", "or", "but", "with", "for", "at", "from",
  "note", "comment", "issue", "problem", "finding", "thing", "one",
]);

// Light stemming: strips common suffixes so "scratched"/"scratch"/
// "scratching" and "leaking"/"leaks"/"leak" collapse to the same token for
// overlap purposes, without pulling in a real stemming library dependency.
function stem(word: string): string {
  return word.replace(/(ing|ed|es|s)$/, "");
}

// Exported so corrections.ts's reference-phrase builders can check whether
// a candidate phrase has any real content BEFORE treating it as a
// reference at all -- "that from to" (leftover pronouns/prepositions after
// stripping a status/space destination) has zero meaningful tokens and
// must be treated as NO reference (falls back to the most-recent-finding
// default below), not as a content reference that then fails to match
// anything and gets wrongly marked unresolved.
export function meaningfulTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !STOP_WORDS.has(token))
    .map(stem);
}

// Fraction of the reference's meaningful tokens that also appear (after
// stemming) among the candidate finding's meaningful tokens. Deliberately
// scored against the reference's token count (not the finding's) -- a
// short, precise reference phrase ("blinds") should only need to find
// "blinds" in a long finding, not vice versa.
function scoreOverlap(referenceTokens: string[], findingTokens: string[]): number {
  if (referenceTokens.length === 0) return 0;
  const findingSet = new Set(findingTokens);
  const matched = referenceTokens.filter((token) => findingSet.has(token)).length;
  return matched / referenceTokens.length;
}

// A correction must clear this bar to be considered a confident match. 0.5
// means "at least half of the reference phrase's meaningful words are
// present in the candidate finding" -- high enough to reject an unrelated
// finding, low enough to tolerate normal inflection/word-order variation.
const CONFIDENCE_THRESHOLD = 0.5;

export type CorrectionReference = { targetSpace?: string; referencePhrase?: string };

export type TargetResolution =
  | { type: "resolved"; index: number }
  | { type: "unresolved"; reason: "no-target-space-match" | "no-confident-match" | "ambiguous" | "no-findings" };

// Resolves which finding a correction targets, given an optional
// reference. Three distinct outcomes, all exercised by
// lib/inspection/__tests__/run.ts:
//   - An explicit space reference ("change the bathroom finding...") does
//     an exact space-name search; no match on that space -> unresolved,
//     never a fallback to an unrelated space's finding (wrong-space-target
//     safety).
//   - A content reference phrase ("the blinds issue...", "disregard the
//     mold comment") is scored via normalized token overlap against every
//     finding's notes; the single best match above the confidence
//     threshold wins. A tie among top-scoring findings, or no finding
//     clearing the threshold at all, is unresolved -- never guessed.
//   - No reference at all (the plain "scratch that"/"change that" forms)
//     targets the most recent finding, preserving the original,
//     well-tested immediate-correction behavior.
export function resolveCorrectionTarget(findings: RawFinding[], reference?: CorrectionReference): TargetResolution {
  if (findings.length === 0) return { type: "unresolved", reason: "no-findings" };

  if (reference?.targetSpace) {
    const target = reference.targetSpace.toLowerCase();
    for (let i = findings.length - 1; i >= 0; i -= 1) {
      if (findings[i].space.toLowerCase().includes(target)) return { type: "resolved", index: i };
    }
    return { type: "unresolved", reason: "no-target-space-match" };
  }

  if (reference?.referencePhrase) {
    const referenceTokens = meaningfulTokens(reference.referencePhrase);
    if (referenceTokens.length === 0) return { type: "unresolved", reason: "no-confident-match" };

    const scored = findings.map((finding, index) => ({ index, score: scoreOverlap(referenceTokens, meaningfulTokens(finding.notes)) }));
    const qualifying = scored.filter((entry) => entry.score >= CONFIDENCE_THRESHOLD);
    if (qualifying.length === 0) return { type: "unresolved", reason: "no-confident-match" };

    const bestScore = Math.max(...qualifying.map((entry) => entry.score));
    const topMatches = qualifying.filter((entry) => entry.score === bestScore);
    if (topMatches.length > 1) return { type: "unresolved", reason: "ambiguous" };

    return { type: "resolved", index: topMatches[0].index };
  }

  return { type: "resolved", index: findings.length - 1 };
}
