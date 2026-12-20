import { buildPhraseSet, buildVocabularySet, OPERATIONAL_VERBS, SPEECH_VERBS } from "@/lib/inspection/vocabulary";

// Context/type-aware heuristic redaction (Sprint 21 rewrite of the Cycle 18
// pure-capitalization heuristic — see docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md
// Finding 1 and evals/ai/scenarios/terminologyRedaction.ts for the false
// positives this replaces). This is still not a substitute for a real NER
// model — it exists to keep the deterministic engine's output honest with
// docs/ENGINEERING_GUIDELINES.md's "no resident PII" rule at acceptable precision AND recall, not
// to guarantee perfect redaction.
//
// Signal order for a bare capitalized token that isn't in the always-allowed
// set:
//   1. Multi-word proper-noun phrase (this token + next capitalized token)
//      matches a known vocabulary phrase (e.g. "Turn Desk", "Crestline
//      Village") -> preserve the whole phrase.
//   2. Single-word vocabulary match (generic housing terms + institution
//      defaults + caller-supplied knownWords) -> preserve.
//   3. Followed by a reporting/speech verb ("said", "mentioned", ...) ->
//      high-confidence person reference -> redact, regardless of sentence
//      position. This is what catches a name at the very start of a
//      dictation (e.g. "Jordan mentioned..."), which the old index===0
//      exemption always missed.
//   3.5. Followed by a copula ("is"/"was"/"'s") then a narrow,
//      deliberately conservative person-exclusive state predicate ("sick",
//      "out sick", "injured", "hurt", "on leave") -> high-confidence person
//      reference -> redact regardless of position (e.g. "Riley is out
//      sick"). Broader predicates like "late"/"out"/"unavailable"/"busy"
//      are intentionally excluded from this set: they describe non-person
//      operational subjects (a vendor, a delivery, a work order) just as
//      often, and a deterministic rule can't safely tell those apart --
//      see the Sprint 21 generalization-hardening report for why this is a
//      documented, conscious precision/recall tradeoff rather than an
//      oversight.
//   4. Followed by an operational/state verb ("passed", "is", "arrived", ...)
//      -> likely a non-person operational subject -> preserve. This
//      generalizes safety to housing nouns not yet enumerated in the
//      vocabulary, without growing an ever-larger allowlist.
//   5. Sentence-initial (first word of the whole text, or immediately after
//      a previous sentence-ending token) with no verb signal either way ->
//      preserve. Ordinary sentence-leading capitalization alone isn't a
//      reliable name signal.
//   6. Otherwise -> redact (conservative default for real PII).
const ALWAYS_ALLOWED = new Set(["I", "AI", "RA", "Bathroom", "Bedroom", "Kitchen", "Living", "Room"]);

const NAME_TOKEN_PATTERN = /^[A-Z][a-z]+$/;

// Unambiguous PII shapes -- unlike name-shaped capitalized words, these
// never collide with ordinary housing vocabulary, so they're redacted
// unconditionally wherever they appear, with no context/position heuristics
// needed.
const EMAIL_PATTERN = /[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}/g;

// Post-Sprint-21-holdout-3 privacy fix: separators between the area code,
// exchange, and line-number groups are now OPTIONAL (a plain `?` on each),
// not just variable in kind -- "(615)5550122" (parens with no space, then
// fully contiguous digits) was previously missed entirely because the old
// pattern required a separator character between every group. This still
// requires the exact 3-3-4 digit grouping (10 digits, or 11 with a leading
// country code), which is what keeps it from matching short operational
// identifiers like a unit/room/building number ("Unit 204", "Building 12")
// -- those never happen to fall into a contiguous 10-11 digit run in real
// housing-ops dictation.
const PHONE_PATTERN = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;

// Narrow, conservative copula + person-exclusive-predicate pattern (Signal
// 3.5 above). Kept intentionally small -- see the comment on the signal
// order above for why broader predicates were deliberately left out.
const HUMAN_STATE_PREDICATE_PATTERN = /^\s*(?:is|was|are|were|'s)\s+(?:out\s+sick|sick|injured|hurt|on\s+leave)\b/i;

function stripPunctuation(token: string): string {
  return token.replace(/^[.,;:!?'"()]+|[.,;:!?'"()]+$/g, "");
}

function endsSentence(bareToken: string): boolean {
  return /[.!?]$/.test(bareToken);
}

export function redactLikelyNames(text: string, knownWords: Set<string>): string {
  const withoutContactInfo = text.replace(EMAIL_PATTERN, "[email removed]").replace(PHONE_PATTERN, "[phone removed]");

  const vocabulary = buildVocabularySet(knownWords);
  const phrases = buildPhraseSet();
  const tokens = withoutContactInfo.split(/(\s+)/);

  const wordIndices: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i] !== "" && !/^\s+$/.test(tokens[i])) wordIndices.push(i);
  }

  const output = [...tokens];
  let skipUntilWordPos = -1;

  for (let wordPos = 0; wordPos < wordIndices.length; wordPos += 1) {
    if (wordPos <= skipUntilWordPos) continue;

    const tokenIndex = wordIndices[wordPos];
    const token = tokens[tokenIndex];
    const bareToken = stripPunctuation(token);

    const sentenceInitial =
      wordPos === 0 || endsSentence(stripPunctuation(tokens[wordIndices[wordPos - 1]]));

    if (!NAME_TOKEN_PATTERN.test(bareToken) || ALWAYS_ALLOWED.has(bareToken)) {
      continue;
    }

    const nextBare = wordPos + 1 < wordIndices.length ? stripPunctuation(tokens[wordIndices[wordPos + 1]]) : "";
    const nextLower = nextBare.toLowerCase();

    // Signal 1: multi-word phrase match.
    if (NAME_TOKEN_PATTERN.test(nextBare) && phrases.has(`${bareToken.toLowerCase()} ${nextLower}`)) {
      skipUntilWordPos = wordPos + 1;
      continue;
    }

    // Signal 2: single-word vocabulary match.
    if (vocabulary.has(bareToken.toLowerCase())) {
      continue;
    }

    // Signal 3: reporting/speech verb -> redact regardless of position.
    if (SPEECH_VERBS.has(nextLower)) {
      output[tokenIndex] = token.replace(bareToken, "[name removed]");
      continue;
    }

    // Signal 3.5: copula + narrow person-exclusive state predicate ->
    // redact regardless of position.
    const trailingText = tokens.slice(tokenIndex + 1).join("");
    if (HUMAN_STATE_PREDICATE_PATTERN.test(trailingText)) {
      output[tokenIndex] = token.replace(bareToken, "[name removed]");
      continue;
    }

    // Signal 4: operational/state verb -> preserve.
    if (OPERATIONAL_VERBS.has(nextLower)) {
      continue;
    }

    // Signal 5: sentence-initial with no verb signal -> preserve.
    if (sentenceInitial) {
      continue;
    }

    // Signal 6: default -> redact.
    output[tokenIndex] = token.replace(bareToken, "[name removed]");
  }

  return output.join("");
}
