import { SPACE_SYNONYM_RULES } from "./vocabulary";

// Canonical space-reference resolver (Sprint 21, generalization-hardening
// pass, item 1). Before this module, the run-on/no-punctuation boundary
// detector (segmentation.ts's splitOnRepeatedSpaceMentions) and the final
// single-clause resolver (resolveExplicitSpace) each had their OWN notion
// of "what counts as a space reference" -- the boundary detector only
// recognized exact literal space names, while the final resolver also
// understood spoken numbers and synonyms. That mismatch meant a space
// reference could "disappear" during boundary detection (a run-on
// utterance saying "bathroom two" never got split into its own clause,
// because the boundary detector's narrower regex didn't recognize the
// spoken-number form) even though the final resolver would have understood
// it perfectly well in isolation. Both callers now go through this single
// module.
//
// What this module understands, derived entirely from the unit's actual
// `availableSpaces` list (never a fixed "bedroom"/"bathroom" special case):
//   - exact space names ("Bathroom 2", "Sleeping Space")
//   - spoken numbers / numeric variants for any space whose name ends in a
//     number ("bathroom two" -> Bathroom 2)
//   - ordinal forms for the same ("the second bathroom" -> Bathroom 2)
//   - lettered instances for any space whose name ends in a single letter
//     ("bedroom c" -> Bedroom C) -- and, symmetrically, an explicit
//     letter/number that does NOT match any real instance of that category
//     is flagged INVALID rather than silently falling through to a guess
//   - generic category-fixture synonyms (kitchen sink/faucet, bathroom
//     toilet/shower, bedroom/closet, living room/lounge) -- resolved only
//     when exactly one real space of that kind exists on this unit
//   - institution-configured aliases, when explicitly supplied by the
//     caller (e.g. a future floor-plan config declaring "bedroom" as an
//     alias for a Studio's "Sleeping Space") -- never invented by this
//     module on its own initiative.

export type SpaceAliasMap = Record<string, string>;

export type SpecificSpaceMatch = {
  index: number;
  length: number;
  // The real space name if this reference resolves, or null if it names a
  // specific letter/number that does not exist on this unit (invalid).
  space: string | null;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const NUMBER_WORD_BY_DIGIT: Record<string, string> = { "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six" };
const ORDINAL_WORD_BY_DIGIT: Record<string, string> = {
  "1": "first",
  "2": "second",
  "3": "third",
  "4": "fourth",
  "5": "fifth",
  "6": "sixth",
};
const DIGIT_BY_NUMBER_WORD: Record<string, string> = Object.fromEntries(
  Object.entries(NUMBER_WORD_BY_DIGIT).map(([digit, word]) => [word, digit]),
);
const DIGIT_BY_ORDINAL_WORD: Record<string, string> = Object.fromEntries(
  Object.entries(ORDINAL_WORD_BY_DIGIT).map(([digit, word]) => [word, digit]),
);

// Post-Sprint-21-holdout-3 fix: an ordinal ("the second bedroom") resolves
// against a LETTERED category (Bedroom A/B/C...) by mapping the ordinal
// position to a letter (2nd -> b), not a digit -- but ONLY when the
// available letters form an unambiguous, contiguous sequence starting at
// 'a'. If the floor plan's lettered instances have a gap (e.g. only
// Bedroom B and Bedroom D exist, no A or C), "the second bedroom" is
// genuinely ambiguous and this deliberately does not guess.
function isLetterKeyed(instances: Map<string, string>): boolean {
  const keys = [...instances.keys()];
  return keys.length > 0 && keys.every((key) => /^[a-z]$/.test(key));
}

function ordinalToLetterKey(ordinalPosition: number, instances: Map<string, string>): string | undefined {
  const letterKeys = [...instances.keys()].sort();
  const isContiguousFromA = letterKeys.every((key, index) => key === String.fromCharCode(97 + index));
  if (!isContiguousFromA) return undefined;
  if (ordinalPosition < 1 || ordinalPosition > letterKeys.length) return undefined;
  return String.fromCharCode(97 + ordinalPosition - 1);
}

// Groups availableSpaces into { base -> { instanceKey -> realSpaceName } }
// for any space whose name ends in a single letter or a number -- e.g.
// "Bedroom A"/"Bedroom B" -> base "bedroom" with instances {a: "Bedroom A",
// b: "Bedroom B"}; "Bathroom 1"/"Bathroom 2" -> base "bathroom" with
// instances {"1": "Bathroom 1", "2": "Bathroom 2"}. Derived purely from the
// real space list, never a hard-coded "bedroom"/"bathroom" special case, so
// it generalizes to any future lettered/numbered category.
function groupByBaseAndInstance(availableSpaces: string[]): Map<string, Map<string, string>> {
  const groups = new Map<string, Map<string, string>>();
  for (const space of availableSpaces) {
    const match = space.match(/^(.+?)\s+([A-Za-z]|\d+)$/);
    if (!match) continue;
    const base = match[1].toLowerCase();
    const instanceKey = match[2].toLowerCase();
    if (!groups.has(base)) groups.set(base, new Map());
    groups.get(base)!.set(instanceKey, space);
  }
  return groups;
}

type RawMatch = { index: number; length: number; space: string | null };

// Exact literal name matches -- always the most specific/reliable signal.
function findExactMatches(text: string, availableSpaces: string[]): RawMatch[] {
  const matches: RawMatch[] = [];
  for (const space of availableSpaces) {
    const pattern = new RegExp(`\\b${escapeRegExp(space)}\\b`, "gi");
    for (const match of text.matchAll(pattern)) {
      if (match.index !== undefined) matches.push({ index: match.index, length: match[0].length, space });
    }
  }
  return matches;
}

// Suffix-form ("bedroom c", "bathroom 2", "bathroom two") and ordinal-form
// ("the second bathroom") matches for lettered/numbered categories, plus
// explicit-but-invalid instances (a letter/number that doesn't exist for
// that base category on this unit).
function findGroupedMatches(text: string, availableSpaces: string[]): RawMatch[] {
  const groups = groupByBaseAndInstance(availableSpaces);
  const matches: RawMatch[] = [];

  for (const [base, instances] of groups) {
    const suffixPattern = new RegExp(`\\b${escapeRegExp(base)}\\s+([a-z]\\b|\\d+\\b|one\\b|two\\b|three\\b|four\\b|five\\b|six\\b)`, "gi");
    for (const match of text.matchAll(suffixPattern)) {
      if (match.index === undefined) continue;
      const rawIdentifier = match[1].toLowerCase();
      const key = DIGIT_BY_NUMBER_WORD[rawIdentifier] ?? rawIdentifier;
      const resolved = instances.get(key) ?? null;
      matches.push({ index: match.index, length: match[0].length, space: resolved });
    }

    const ordinalAlternation = Object.keys(DIGIT_BY_ORDINAL_WORD).join("|");
    const ordinalPattern = new RegExp(`\\b(?:the\\s+)?(${ordinalAlternation})\\s+${escapeRegExp(base)}\\b`, "gi");
    const letterKeyed = isLetterKeyed(instances);
    for (const match of text.matchAll(ordinalPattern)) {
      if (match.index === undefined) continue;
      const digitKey = DIGIT_BY_ORDINAL_WORD[match[1].toLowerCase()];
      let resolved: string | undefined;
      if (digitKey && letterKeyed) {
        const letterKey = ordinalToLetterKey(Number(digitKey), instances);
        resolved = letterKey ? instances.get(letterKey) : undefined;
      } else if (digitKey) {
        resolved = instances.get(digitKey);
      }
      matches.push({ index: match.index, length: match[0].length, space: resolved ?? null });
    }
  }

  return matches;
}

function dedupeOverlapping(matches: RawMatch[]): SpecificSpaceMatch[] {
  const sorted = [...matches].sort((a, b) => a.index - b.index || b.length - a.length);
  const result: SpecificSpaceMatch[] = [];
  let lastEnd = -1;
  for (const match of sorted) {
    if (match.index < lastEnd) continue; // overlaps a longer/earlier match already kept
    result.push(match);
    lastEnd = match.index + match.length;
  }
  return result;
}

// Finds every position where a SPECIFIC space is named -- exact name,
// spoken-number/ordinal form, or an explicit-but-invalid lettered/numbered
// instance. This is the single source of truth for BOTH the run-on
// boundary detector and the final single-clause resolver (see
// segmentation.ts) -- a specific space reference can no longer "disappear"
// depending on which caller happens to be asking.
export function findSpecificSpaceMatches(text: string, availableSpaces: string[]): SpecificSpaceMatch[] {
  if (availableSpaces.length === 0) return [];
  const matches = [...findExactMatches(text, availableSpaces), ...findGroupedMatches(text, availableSpaces)];
  return dedupeOverlapping(matches);
}

// Finds a generic category-fixture synonym reference (bare "kitchen"/
// "bathroom"/"bedroom"/"closet"/"living room" fixture words with no
// specific letter/number) -- resolves only when exactly one real space of
// that kind exists. Deliberately NOT used for boundary detection (a common
// word like "bathroom" appearing incidentally mid-sentence should not
// itself force a clause split) -- only for final single-clause resolution,
// as a fallback after findSpecificSpaceMatches finds nothing.
export function findGenericSynonymMatch(text: string, availableSpaces: string[], aliases: SpaceAliasMap = {}): string | undefined {
  for (const [alias, target] of Object.entries(aliases)) {
    if (new RegExp(`\\b${escapeRegExp(alias)}\\b`, "i").test(text) && availableSpaces.includes(target)) {
      return target;
    }
  }
  for (const rule of SPACE_SYNONYM_RULES) {
    if (rule.pattern.source.includes("shared")) continue;
    if (rule.pattern.test(text)) {
      const resolved = rule.resolve(availableSpaces);
      if (resolved) return resolved;
    }
  }
  return undefined;
}
