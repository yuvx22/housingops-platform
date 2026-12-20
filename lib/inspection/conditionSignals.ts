// Condition/status normalization layer (Sprint 21 generalization-hardening
// pass). Replaces several of extraction.ts's flat, literal keyword lists
// for genuinely *generalizable* condition/status language -- damage
// descriptors, stuck/jammed descriptors, continuous-malfunction phrasing,
// and positive-condition phrasing -- with small regex PATTERN GROUPS that
// cover morphological variants and word-order variants systematically
// (e.g. "torn"/"tearing"/"tear", "runs constantly"/"running non-stop"/
// "keeps running"), rather than an ever-growing flat list of literal
// phrases copied from whatever the current test corpus happens to say.
//
// Domain-specific fixture/category nouns (mold, faucet, roach, smoke
// detector, ...) are deliberately NOT moved here -- those are legitimately
// closed vocabulary naming a specific problem *type*, not a generalizable
// condition *descriptor*, and stay as literal keyword lists in
// extraction.ts's CATEGORY_KEYWORDS.
//
// Each pattern group is a single exported RegExp so a future institutional
// vocabulary layer (docs/VISION.md Section 14) can extend coverage by
// adding alternatives to these patterns, rather than maintaining a parallel
// list of full phrases.

// Physical damage, in any of its common inflections -- "broken"/"broke"/
// "breaking", "cracked"/"cracking"/"crack", "torn"/"tearing"/"tear",
// "ripped"/"ripping"/"rip", "dented"/"denting"/"dent" -- via word-stem
// alternation rather than enumerating every inflected form.
export const DAMAGE_PATTERN = /\b(?:damag\w*|broke\w*|crack\w*|torn|tear\w*|ripp?\w*|dent\w*|hole)\b/i;

// Something that won't move/operate the way it should -- "stuck",
// "jammed"/"jamming"/"jams", "wedged", or "will/can not open/close/shut/
// slide/budge/move" (post-negation-normalization form of "won't"/"can't" --
// see extraction.ts's normalizeNegations) in any of those verb forms.
export const STUCK_PATTERN = /\b(?:stuck|jam\w*|wedged|(?:will|can)\s+not\s+(?:open|close|shut|slide|budge|move))\b/i;

// A fixture actively malfunctioning on an ongoing basis, regardless of verb
// tense or word order -- "keeps running", "running/runs continuously/non-
// stop/constantly", "will not stop" (normalized form of "won't stop").
export const CONTINUOUS_MALFUNCTION_PATTERN =
  /\b(?:keeps?\s+running|running\s+(?:continuously|non-?stop|constantly)|runs\s+(?:continuously|non-?stop|constantly)|will\s+not\s+stop)\b/i;

// A curated (not exhaustive) alternation of appliance/fixture malfunction
// verbs following "not" -- covering both the gerund form ("is not
// working") and the base form ("does not work"), since do-support negation
// ("doesn't work") and gerund negation ("isn't working") are different
// grammatical constructions with the same meaning. Intentionally scoped to
// real housing-fixture verbs rather than a bare `not \w+` pattern, which
// would be too broad and risk false-triggering on unrelated negated
// statements.
export const NOT_FUNCTIONING_PATTERN =
  /\bnot\s+(?:working|work|cooling|cool|heating|heat|responding|respond|venting|vent|functioning|function|draining|drain|closing|close|opening|open|latching|latch)\b/i;

// A positive/no-issue condition statement -- "looks good/great/fine/clean/
// ok/okay", "no issues (found)", "no problems (at all)", "in good shape/
// condition", or the bare adjectives "fine"/"clean"/"good"/"passed"/
// "ready" on their own.
export const POSITIVE_CONDITION_PATTERN =
  /\b(?:looks?\s+(?:good|great|fine|clean|ok|okay)|no\s+issues?(?:\s+found)?|no\s+problems?(?:\s+at\s+all)?|in\s+good\s+(?:shape|condition)|good\s+(?:shape|condition)|good|fine|clean|passed|ready)\b/i;

// A general "this needs a look" signal that doesn't rise to an explicit
// failure -- "needs/should be checked/fixed/looked at/a look/attention/repair".
export const NEEDS_LOOK_PATTERN = /\b(?:needs?\s+(?:a\s+)?(?:look|attention|repair|fix)\b|should\s+(?:be\s+)?(?:checked|fixed|looked\s+at)\b)/i;

// Tests a condition pattern (DAMAGE_PATTERN/STUCK_PATTERN) while preserving
// positive/negative polarity: "isn't damaged"/"nothing is broken" negates
// an otherwise-bad word into a GOOD statement, and must not trigger a
// Failed/Maintenance signal just because the bad word appears somewhere in
// the sentence. NOT_FUNCTIONING_PATTERN and CONTINUOUS_MALFUNCTION_PATTERN
// don't need this guard -- negation is already baked into their meaning
// ("not working" IS the failure signal, not something to un-negate).
export function testConditionPattern(pattern: RegExp, lower: string): boolean {
  const match = pattern.exec(lower);
  if (!match || match.index === undefined) return false;
  const before = lower.slice(Math.max(0, match.index - 20), match.index);
  const isLocallyNegated = /\b(?:not|no|never)\s+[\w-]*\s*$/.test(before);
  return !isLocallyNegated;
}
