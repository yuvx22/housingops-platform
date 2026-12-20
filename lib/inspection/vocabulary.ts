// Extensible housing-domain vocabulary and normalization layer (Sprint 21).
//
// This is the single source of truth for "words/phrases HousingOps already
// understands" — used by redaction (lib/ai/redact.ts) to avoid treating
// ordinary operational nouns as resident names, and by the inspection
// extraction engine (lib/inspection/extraction.ts, segmentation.ts) to
// recognize spaces, statuses, categories, and priorities from free-form
// dictation.
//
// Split into two tiers on purpose (docs/ENGINEERING_GUIDELINES.md / docs/VISION.md Section 14):
// - GENERIC_HOUSING_VOCABULARY: universal housing-operations terminology,
//   safe to ship for any institution.
// - defaultInstitutionVocabulary(): example institution-specific terms
//   (property/building names) for the current Bayview Housing test corpus.
//   This is intentionally a swappable default, not a hard-coded schema —
//   a future Housing Blueprint/Implementation Engine installation would
//   supply its own list here instead.

export type VocabularyEntry = {
  term: string;
  synonyms?: string[];
};

// Generic, institution-agnostic housing/operations vocabulary. Every entry
// is lowercase; multi-word entries are phrases (checked before single-word
// fallback matching).
export const GENERIC_HOUSING_VOCABULARY: string[] = [
  // Structural / spatial
  "unit",
  "units",
  "room",
  "rooms",
  "building",
  "buildings",
  "floor",
  "floors",
  "floor plan",
  "residence hall",
  "hall",
  "property",
  "community",
  "suite",
  "apartment",
  "living room",
  "living area",
  "kitchen",
  "bathroom",
  "bedroom",
  "closet",
  "sleeping space",
  "hallway",
  "common area",

  // Roles
  "ra",
  "resident assistant",
  "inspector",
  "vendor",
  "vendor coordinator",
  "housekeeping",
  "maintenance",
  "operations",
  "operations lead",
  "supervisor",
  "coordinator",

  // Process / workflow
  "checkout",
  "check-in",
  "check-out",
  "inspection",
  "reinspection",
  "walkthrough",
  "final walkthrough",
  "make-ready",
  "make ready",
  "work order",
  "turn",
  "turn desk",
  "turn season",
  "summer turn",
  "readiness",
  "move-in",
  "move-out",
  "checklist",
  "finding",
  "issue",
  "task",
  "blocker",
  "move-in blocker",

  // Fixtures / building components
  "blinds",
  "baseboard",
  "caulking",
  "hvac",
  "pest control",
  "fixture",
  "fixtures",
  "faucet",
  "sink",
  "toilet",
  "shower",
  "tub",
  "outlet",
  "smoke detector",
  "fire alarm",
  "carpet",
  "cabinet",
  "drawer",
  "appliance",
  "refrigerator",
  "fridge",
  "dishwasher",
  "microwave",
  "stove",
  "oven",

  // Ordinary sentence-shape words that show up sentence-initial a lot in
  // dictation and should never be mistaken for a name.
  "everything",
  "walkthrough",
  "update",
  "notes",
  "team",
  "work",
  "started",
  "finished",
  "completed",
];

// Multi-word phrases worth matching as a unit (checked greedily before
// single-word fallback so e.g. "Turn Desk" isn't split into "Turn" +
// "Desk" and evaluated independently).
export const GENERIC_HOUSING_PHRASES: string[] = GENERIC_HOUSING_VOCABULARY.filter((term) =>
  term.includes(" "),
);

// Example/default institution vocabulary for the current Bayview Housing
// test corpus (property + building names appearing in data/units.ts and the
// eval fixtures). Swap this for a real institution's list once the Housing
// Blueprint/Implementation Engine (docs/VISION.md Section 14) exists —
// nothing here should be treated as a permanent universal schema.
export function defaultInstitutionVocabulary(): string[] {
  return [
    "crestline",
    "crestline village",
    "harborview",
    "harborview apartments",
    "aspen",
    "birchwood",
    "harbor",
    "harbor hall",
    "cove",
    "cove hall",
    "summit",
    "summit hall",
    "crest",
    "crest hall",
    "bay point",
    "north ridge",
  ];
}

// Closed, well-defined calendar vocabulary — never resident PII, so always
// safe to preserve regardless of context. Kept separate from the housing
// domain list above since it's not housing-specific.
export const CALENDAR_TERMS: string[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "today",
  "tomorrow",
  "yesterday",
];

// Reporting/speech verbs — when a capitalized word is immediately followed
// by one of these, it is very likely the subject of a sentence describing
// what a *person* said, which is a strong positive signal for a resident/
// staff name rather than an operational noun.
export const SPEECH_VERBS = new Set([
  "said",
  "mentioned",
  "reported",
  "told",
  "confirmed",
  "stated",
  "noted",
  "indicated",
  "replied",
  "asked",
  "texted",
  "called",
  "informed",
  "explained",
  "added",
]);

// Operational/state verbs — when a capitalized word is immediately followed
// by one of these, it is very likely an inanimate/organizational subject
// (a unit, building, vendor, process step, etc.) rather than a person. This
// generalizes redaction safety to housing nouns not yet in the vocabulary
// list above, without needing an ever-growing allowlist.
//
// Post-Sprint-21-holdout fix: generic copulas/auxiliaries ("is", "was",
// "are", "were", "has", "have") were removed from this list. They follow
// real personal names just as often as operational nouns ("Riley is out
// sick" was wrongly preserved instead of redacted -- see holdout case
// H-27), so they were a net recall risk for actual PII rather than a
// reliable operational signal. Only verbs that are distinctively about a
// process/record/entity (not a person) remain.
export const OPERATIONAL_VERBS = new Set([
  "passed",
  "failed",
  "needs",
  "needed",
  "requires",
  "scheduled",
  "approved",
  "completed",
  "arrived",
  "remains",
  "stays",
  "looks",
  "appears",
]);

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}

export function buildVocabularySet(extraWords: Iterable<string> = []): Set<string> {
  const words = new Set<string>();
  for (const term of GENERIC_HOUSING_VOCABULARY) words.add(normalizeWord(term));
  for (const term of CALENDAR_TERMS) words.add(normalizeWord(term));
  for (const term of defaultInstitutionVocabulary()) words.add(normalizeWord(term));
  for (const term of extraWords) words.add(normalizeWord(term));
  return words;
}

export function buildPhraseSet(extraPhrases: Iterable<string> = []): Set<string> {
  const phrases = new Set<string>();
  for (const term of GENERIC_HOUSING_PHRASES) phrases.add(normalizeWord(term));
  for (const term of defaultInstitutionVocabulary()) {
    if (term.includes(" ")) phrases.add(normalizeWord(term));
  }
  for (const term of extraPhrases) {
    if (term.includes(" ")) phrases.add(normalizeWord(term));
  }
  return phrases;
}

// --- Space-name normalization -----------------------------------------
// Synonym patterns used to resolve a spoken/descriptive reference to a real
// space name from a unit's actual space list. Kept here (rather than
// duplicated in localProvider.ts and the segmentation engine) so both share
// one definition.
export type SpaceSynonymRule = {
  pattern: RegExp;
  resolve: (availableSpaces: string[]) => string | undefined;
};

function findByIncludes(availableSpaces: string[], needle: string): string | undefined {
  return availableSpaces.find((space) => space.toLowerCase().includes(needle));
}

// Post-Sprint-21-holdout fix: a bare, unqualified mention of a category that
// has MULTIPLE instances on this unit (e.g. "bedroom" when the unit has
// Bedroom A-D, or "bathroom" when it has Bathroom 1-2) is genuinely
// ambiguous and must not silently resolve to "whichever one comes first" --
// the unseen holdout (H-16/H-17) showed this produced a real
// misattribution: "the last bedroom on the left" and even an explicitly
// invalid "Bedroom F" both silently resolved to Bedroom A. Only resolve via
// this fallback when exactly one space of that kind exists.
function findUnambiguous(availableSpaces: string[], needle: string): string | undefined {
  const matches = availableSpaces.filter((space) => space.toLowerCase().includes(needle));
  return matches.length === 1 ? matches[0] : undefined;
}

export const SPACE_SYNONYM_RULES: SpaceSynonymRule[] = [
  {
    pattern: /\bkitchen\b|\bsink\b|\bfaucet\b|\bfridge\b|\brefrigerator\b|\bstove\b|\boven\b|\bdishwasher\b/,
    resolve: (spaces) => findByIncludes(spaces, "kitchen"),
  },
  {
    pattern: /\bliving room\b|\bliving area\b|\blounge\b/,
    resolve: (spaces) => findByIncludes(spaces, "living"),
  },
  {
    pattern: /\bbedroom\b|\bcloset\b/,
    resolve: (spaces) => findUnambiguous(spaces, "bedroom"),
  },
  // Descriptive references to a shared bathroom between two named bedrooms
  // (real housing terminology per Section 7 of the work order) — resolves
  // to the second/higher-numbered bathroom when there are exactly two, a
  // reasonable default for the common "Bathroom 2 sits between the back two
  // bedrooms" floor-plan convention; documented as a heuristic, not a
  // guarantee, since the real mapping depends on the actual floor plan.
  {
    pattern: /\bshared bathroom\b/,
    resolve: (spaces) => {
      const bathrooms = spaces.filter((space) => /^bathroom/i.test(space));
      return bathrooms.length >= 2 ? bathrooms[bathrooms.length - 1] : bathrooms[0];
    },
  },
  {
    pattern: /\bbathroom\b|\btoilet\b|\bshower\b|\btub\b/,
    resolve: (spaces) => findUnambiguous(spaces, "bathroom"),
  },
];
