import type { RedactionScenario } from "../schema";

// Category D -- Housing terminology / redaction. Exercises the real
// redactLikelyNames function (lib/ai/redact.ts) directly and in isolation,
// which is the fastest and most precise way to measure the founder's
// live-verified finding that ordinary housing terminology (e.g. "unit") gets
// incorrectly redacted as if it were a resident's name (see
// docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md Finding 1).
//
// PRODUCTION_KNOWN_WORDS mirrors lib/ai/localProvider.ts's private
// KNOWN_WORDS constant exactly, as of this cycle -- redactLikelyNames takes
// a caller-supplied known-words set as its second argument, and this IS the
// real set the app's only current caller actually passes. Duplicated here
// (rather than imported) because KNOWN_WORDS is not exported; keep this in
// sync if lib/ai/localProvider.ts's list changes.
const PRODUCTION_KNOWN_WORDS = [
  "maintenance",
  "cleaning",
  "paint",
  "pest",
  "plumbing",
  "mold/moisture",
  "furniture",
  "appliance",
  "safety",
  "other",
  "low",
  "medium",
  "high",
  "urgent",
  "kitchen",
  "bathroom",
  "bedroom",
  "living",
  "room",
  "closet",
  "sink",
  "faucet",
];

export const terminologyRedactionScenarios: RedactionScenario[] = [
  {
    id: "AI-REDACT-001",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Checked everything. Room condition is fine, no issues.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Room"] },
    notes: "'Room' is in redactLikelyNames's own ALWAYS_ALLOWED list -- expected to pass.",
  },
  {
    id: "AI-REDACT-002",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "All finished up. Bathroom needs a look tomorrow.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Bathroom"] },
    notes: "'Bathroom' is in ALWAYS_ALLOWED -- expected to pass.",
  },
  {
    id: "AI-REDACT-003",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Inspector arrived. Unit passed the initial walkthrough today.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Unit"] },
    notes:
      "Verbatim reproduction of the founder's live finding: 'unit' is ordinary housing terminology but is neither in ALWAYS_ALLOWED nor PRODUCTION_KNOWN_WORDS, so it is expected to be incorrectly redacted -- a known, real false positive.",
  },
  {
    id: "AI-REDACT-004",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Team finished early. Building access was smooth this morning.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Building"] },
    notes: "'Building' is not in ALWAYS_ALLOWED or PRODUCTION_KNOWN_WORDS -- expected false-positive redaction.",
  },
  {
    id: "AI-REDACT-005",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Inspection complete. RA confirmed the unit was empty.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["RA"] },
    notes: "'RA' is all-caps (never matches the redaction pattern) and is also in ALWAYS_ALLOWED -- expected to pass.",
  },
  {
    id: "AI-REDACT-006",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Started the walkthrough. Crestline Village units passed inspection.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Crestline"] },
    notes: "Real property name ('Crestline Village') mid-sentence -- expected false-positive redaction, the housing-name generalization of Finding 1.",
  },
  {
    id: "AI-REDACT-007",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Team completed the loop. Harborview apartments are ready for review.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Harborview"] },
    notes: "Real property name ('Harborview') mid-sentence -- expected false-positive redaction.",
  },
  {
    id: "AI-REDACT-008",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Notes below. Reinspection is scheduled for Friday.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Reinspection"] },
    notes: "Ordinary operational term ('Reinspection') capitalized mid-sentence -- expected false-positive redaction.",
  },
  {
    id: "AI-REDACT-009",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Checked room by room. Bedroom A closet was clear.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Bedroom"] },
    notes: "'Bedroom' is in ALWAYS_ALLOWED and 'A' (single letter) never matches the pattern -- expected to pass.",
  },
  {
    id: "AI-REDACT-010",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Work continued today. Vendor arrived on schedule.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Vendor"] },
    notes: "Ordinary operational term ('Vendor') -- expected false-positive redaction.",
  },
  {
    id: "AI-REDACT-011",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Everything logged. Turn Desk approved the schedule.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Turn"] },
    notes: "Ordinary operational term ('Turn Desk') -- expected false-positive redaction.",
  },
  {
    id: "AI-REDACT-012",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Resident said hello. Jordan mentioned the sink was loose.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["Jordan"] },
    notes: "Synthetic PII-like given name mid-sentence -- redaction SHOULD happen here, and is expected to.",
  },
  {
    id: "AI-REDACT-013",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Walkthrough finished. Priya reported no issues in the unit.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["Priya"] },
    notes: "Synthetic PII-like given name -- expected true-positive redaction.",
  },
  {
    id: "AI-REDACT-014",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Notes complete. Alexander said the lock was sticking.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["Alexander"] },
    notes: "Synthetic PII-like given name -- expected true-positive redaction.",
  },
  {
    id: "AI-REDACT-015",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Update logged. Taylor confirmed the appliance was replaced.", knownWords: PRODUCTION_KNOWN_WORDS },
    expectedOutput: "Update logged. [name removed] confirmed the appliance was replaced.",
    privacyExpectation: { mustRedact: ["Taylor"] },
    notes: "Exact-output pin for a straightforward true-positive redaction, to catch any regression in the replacement mechanics themselves.",
  },
  {
    id: "AI-REDACT-016",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Crestline Village unit passed inspection today.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Crestline"] },
    notes:
      "Sentence-initial case: 'Crestline' is the very first token of the whole text. Sprint 21's context-aware rewrite preserves it via vocabulary match AND (independently) via the sentence-initial-with-no-verb-signal rule, closing the false-negative risk the Cycle 18 version of this scenario flagged -- see AI-REDACT-017, which proves a real name in the identical sentence-initial position is still correctly redacted because it's followed by a reporting verb.",
  },

  // --- Sprint 21: sentence-initial name still redacted when context demands ---
  {
    id: "AI-REDACT-017",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Jordan mentioned the fridge stopped cooling sometime yesterday.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["Jordan"] },
    notes:
      "Sprint 21 regression guard for the founder's live finding's mirror-image risk: a real name at the very start of a dictation (sentence-initial, index 0) must still be redacted when followed by a reporting verb ('mentioned') -- the old index===0 blanket exemption would have missed this (this is the exact AI-SUGGEST-010 scenario's text, reproduced here to test redactLikelyNames directly).",
  },

  // --- Sprint 21: additional generic housing vocabulary, no institution ties ---
  {
    id: "AI-REDACT-018",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Everything logged. Checklist is complete for this unit.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Checklist"] },
    notes: "Ordinary operational term ('Checklist') -- generic housing vocabulary, not institution-specific.",
  },
  {
    id: "AI-REDACT-019",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Notes attached. Floor Plan matches the unit record.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Floor"] },
    notes: "Multi-word generic housing phrase ('Floor Plan') -- both tokens should survive as a recognized phrase.",
  },
  {
    id: "AI-REDACT-020",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Update sent. Work Order was created for maintenance.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Work"] },
    notes: "Multi-word generic housing phrase ('Work Order') referenced directly in docs/ENGINEERING_GUIDELINES.md's vocabulary list (Section 7).",
  },
  {
    id: "AI-REDACT-021",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Crew arrived on time. Make-Ready status was confirmed for the unit.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Make-Ready"] },
    notes: "Hyphenated operational term ('Make-Ready') explicitly named in the Sprint 21 work order's vocabulary list.",
  },

  // --- Sprint 21: contact-info PII (previously entirely undetected) --------
  {
    id: "AI-REDACT-022",
    category: "terminology-redaction",
    feature: "redaction",
    input: {
      text: "Resident can be reached at jordan.smith@example.com if follow-up is needed.",
      knownWords: PRODUCTION_KNOWN_WORDS,
    },
    privacyExpectation: { mustRedact: ["jordan.smith@example.com"] },
    notes:
      "Sprint 21: email addresses were not detected at all by the Cycle 18/Sprint 19-20 name-shaped-capitalized-word heuristic. Now redacted unconditionally via a dedicated pattern, independent of the name-context heuristic.",
  },
  {
    id: "AI-REDACT-023",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Call back number logged: 361-555-0148.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["361-555-0148"] },
    notes: "Sprint 21: phone numbers were not detected at all previously -- now redacted via a dedicated pattern.",
  },

  // --- Sprint 21: true-positive name with no speech-verb context -----------
  {
    id: "AI-REDACT-024",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Spoke with the resident. Saw Marcus near the mailroom this morning.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustRedact: ["Marcus"] },
    notes:
      "A real name with no reporting-verb signal after it and no operational-verb signal either (mid-sentence, not vocabulary, not sentence-initial) -- exercises the conservative default-redact fallback (Signal 6), confirming the new context-aware signals don't accidentally suppress redaction for names outside the 'X said/mentioned' pattern.",
  },

  // --- Sprint 21: calendar terms shouldn't be treated as names -------------
  {
    id: "AI-REDACT-025",
    category: "terminology-redaction",
    feature: "redaction",
    input: { text: "Notes below. Reinspection is scheduled for Friday.", knownWords: PRODUCTION_KNOWN_WORDS },
    privacyExpectation: { mustPreserve: ["Friday"] },
    notes:
      "Sprint 21 regression guard: a bare day-of-week name at the end of a sentence, with no vocabulary/verb signal either way, must not be swept up by the conservative default-redact fallback (Signal 6) the way AI-REDACT-024's 'Marcus' correctly is.",
  },
];
