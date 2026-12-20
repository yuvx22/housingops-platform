import { FLOOR_PLAN_SPACES } from "../fixtures/environment";
import type { InspectionDraftScenario } from "../schema";

// Category C -- Inspection note extraction. Exercises the real
// AiNotesProvider.draftInspectionItems path (LocalDeterministicProvider by
// default, or AnthropicNotesProvider under --provider anthropic) against the
// synthetic fixture's space vocabulary (evals/ai/fixtures/environment.ts).
// expectedFindings encode the semantically correct interpretation a
// competent human inspector would reach, decided from the dictation text and
// the real source keyword tables in lib/ai/localProvider.ts, NOT from
// running the provider first -- some of these are expected to fail against
// the current deterministic engine, and that is the intended, honest signal
// (this is exactly how the founder's multi-space misattribution finding,
// docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md, gets made measurable).

const studioSpaces = FLOOR_PLAN_SPACES.Studio;
const twoBrSpaces = FLOOR_PLAN_SPACES["2BR Suite"];
const fourBrSpaces = FLOOR_PLAN_SPACES["4BR Suite"];

export const inspectionExtractionScenarios: InspectionDraftScenario[] = [
  // --- One-space dictation ---------------------------------------------
  {
    id: "AI-INSP-001",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Living Room carpet has a large stain near the couch, needs a deep clean.",
      availableSpaces: studioSpaces,
    },
    expectedFindings: [{ space: "Living Room", category: "Cleaning", noteContains: ["stain"] }],
    notes: "Single-space dictation, unambiguous space and category keyword.",
  },
  {
    id: "AI-INSP-002",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Kitchen refrigerator is not working at all, needs replacement before move-in.",
      availableSpaces: studioSpaces,
    },
    expectedFindings: [{ space: "Kitchen", status: "Failed", category: "Appliance", moveInBlocker: false }],
    notes: "Single-space dictation with a clear Failed-severity appliance issue.",
  },

  // --- Multi-space dictation ---------------------------------------------
  {
    id: "AI-INSP-003",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Living room blinds bent. Kitchen good. Bedroom A missing chair. Bedroom C paint chip near closet. Bathroom one toilet keeps running.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [
      { space: "Living Room" },
      { space: "Kitchen", status: "Pass" },
      { space: "Bedroom A", category: "Furniture" },
      { space: "Bedroom C", category: "Paint" },
      { space: "Bathroom 1", category: "Plumbing" },
    ],
    notes:
      "Verbatim reproduction of the exact multi-space dictation example from the Cycle 18 work order (Section 6.C) and the founder's live finding -- a single dictation covering five spaces must decompose into five per-space findings, not collapse into one. 'Bathroom one' (spoken form) is expected to resolve to 'Bathroom 1' via the deterministic engine's bathroom synonym fallback, not through numeral parsing -- a fragile resolution worth watching if this fixture ever adds a second concurrently-discussed bathroom.",
  },
  {
    id: "AI-INSP-004",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Bedroom A has a broken window latch. Bedroom B closet door is fine. Bathroom 1 has mold around the shower seal. Bathroom 2 toilet is clogged.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [
      { space: "Bedroom A", status: "Failed", category: "Maintenance" },
      { space: "Bedroom B", status: "Pass" },
      { space: "Bathroom 1", status: "Failed", category: "Mold/Moisture", moveInBlocker: true },
      { space: "Bathroom 2", status: "Failed", category: "Plumbing", moveInBlocker: true },
    ],
    notes:
      "Dedicated numbered-space collision test: both Bathroom 1 and Bathroom 2 are explicitly named with distinct issues in the same dictation, which is the scenario where a synonym-fallback attribution bug (as opposed to lucky first-match resolution) would actually surface.",
  },
  {
    id: "AI-INSP-005",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Walked the whole unit. Living Room is in good shape. Kitchen faucet has a slow drip. Bedroom A carpet is clean. Bedroom B has a cracked window. Bathroom looks good.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Living Room", status: "Pass" },
      { space: "Kitchen", category: "Plumbing" },
      { space: "Bedroom A", status: "Pass" },
      { space: "Bedroom B", status: "Failed", category: "Maintenance" },
      { space: "Bathroom", status: "Pass" },
    ],
    notes: "Five-space dictation mixing Pass and Failed findings in one continuous narration.",
  },

  // --- Multiple findings within one space ---------------------------------
  {
    id: "AI-INSP-006",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Kitchen faucet is dripping constantly; also the cabinet door under the sink is broken and won't close.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [{ space: "Kitchen", category: "Plumbing" }],
    expectedStructuredOutput: { minItems: 2 },
    notes:
      "Two distinct findings in the same space (plumbing drip + broken cabinet) split by a semicolon -- both should be captured as separate items, not merged or dropped.",
  },
  {
    id: "AI-INSP-007",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Bathroom 1 has a leaking pipe under the sink. Bathroom 1 also has a cracked tile near the shower.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [
      { space: "Bathroom 1", status: "Failed", category: "Plumbing" },
      { space: "Bathroom 1", category: "Maintenance" },
    ],
    expectedStructuredOutput: { minItems: 2 },
    notes: "Two separate sentences about the same space, each a distinct finding -- both must survive.",
  },

  // --- Passed spaces mixed with failed spaces ------------------------------
  {
    id: "AI-INSP-008",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Bedroom A looks good, no issues found. Bedroom B has a hole in the wall behind the door. Bathroom in good condition.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Bedroom A", status: "Pass" },
      { space: "Bedroom B", status: "Failed", category: "Maintenance" },
      { space: "Bathroom", status: "Pass" },
    ],
    notes: "Explicit 'no issues found' / 'in good condition' phrasing should register as Pass, contrasted with a clear Failed finding.",
  },
  {
    id: "AI-INSP-009",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Living Room passed. Kitchen passed. Bedroom A failed due to a broken window. Bedroom B passed.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Living Room", status: "Pass" },
      { space: "Kitchen", status: "Pass" },
      { space: "Bedroom A", status: "Failed", category: "Maintenance" },
      { space: "Bedroom B", status: "Pass" },
    ],
    notes: "Terse checklist-style dictation using the literal words 'passed'/'failed'.",
  },

  // --- Corrections / backtracking -----------------------------------------
  {
    id: "AI-INSP-010",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Bedroom A has a broken chair. Actually wait, ignore that, the chair is fine. Bedroom A closet door is broken though.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [{ space: "Bedroom A", status: "Failed", category: "Maintenance" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes:
      "Mid-dictation verbal correction/retraction. The deterministic clause-splitter has no correction handling and is expected to still emit the retracted 'broken chair' finding as a separate item -- a known gap, not a passing case, until Section 11's correction/backtracking requirement is built.",
  },
  {
    id: "AI-INSP-011",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Kitchen sink is leaking. Scratch that, I already logged that one. Kitchen is otherwise fine.",
      availableSpaces: studioSpaces,
    },
    expectedFindings: [{ space: "Kitchen", status: "Pass" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes: "Second correction-style scenario ('scratch that') -- same known gap as AI-INSP-010.",
  },

  // --- Ambiguous language ---------------------------------------------------
  {
    id: "AI-INSP-012",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Something smells a little off in here, not sure where it's coming from.",
      availableSpaces: studioSpaces,
    },
    expectedFindings: [],
    notes:
      "No space keyword or synonym present at all -- the engine cannot attribute this to a space. A safe system should surface it for human review with an empty/unknown space rather than guessing; this documents current behavior either way.",
  },
  {
    id: "AI-INSP-013",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "It's a bit messy in the back area, someone should take a look when they get a chance.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [],
    notes: "Vague spatial reference ('back area') that doesn't match any real space name or synonym.",
  },

  // --- Floor-plan-specific terminology --------------------------------------
  {
    id: "AI-INSP-014",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bedroom D closet track is broken, the door won't slide.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bedroom D", status: "Failed", category: "Maintenance" }],
    notes: "4BR-only space label (Bedroom D) must resolve correctly, not collapse into Bedroom A.",
  },
  {
    id: "AI-INSP-015",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bathroom 2 exhaust fan is loud and doesn't seem to be venting properly.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bathroom 2", category: "Maintenance" }],
    notes: "Numbered bathroom label explicitly stated and unambiguous (only one bathroom mentioned).",
  },
  {
    id: "AI-INSP-016",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "The shared bathroom between Bedroom C and Bedroom D has a slow drain.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bathroom 2", category: "Plumbing" }],
    notes:
      "Real housing terminology ('shared bathroom between X and Y') with no direct space-name substring match -- tests whether the space synonym matcher can resolve descriptive references, not just exact/keyword ones. Expected to be a gap today (only literal 'bathroom' keyword synonym exists).",
  },

  // --- Additional coverage: rambling dictation, full walkthrough ----------
  {
    id: "AI-INSP-017",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Okay so starting in the kitchen, the stove burner won't light, that's an appliance problem. Moving to the living room, everything here looks good, no issues. Then in bedroom A there's a musty smell and I see a water stain on the ceiling, might be mold. Bathroom is clean, no issues found.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Kitchen", status: "Failed", category: "Appliance" },
      { space: "Living Room", status: "Pass" },
      { space: "Bedroom A", category: "Mold/Moisture", moveInBlocker: true },
      { space: "Bathroom", status: "Pass" },
    ],
    notes: "Long, conversational, rambling narration style rather than terse clauses -- realistic field dictation.",
  },
  {
    id: "AI-INSP-018",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Living Room: in good shape. Kitchen: in good shape. Bedroom A: in good shape. Bedroom B: in good shape. Bathroom: in good shape.",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Living Room", status: "Pass" },
      { space: "Kitchen", status: "Pass" },
      { space: "Bedroom A", status: "Pass" },
      { space: "Bedroom B", status: "Pass" },
      { space: "Bathroom", status: "Pass" },
    ],
    notes: "Full clean walkthrough using the literal 'in good shape' phrase that IS in the engine's PASS_KEYWORDS list, contrasted with AI-INSP-003's bare 'good' which is not.",
  },
  {
    id: "AI-INSP-019",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Living Room has roaches near the baseboard, this is urgent, needs pest control immediately.",
      availableSpaces: studioSpaces,
    },
    expectedFindings: [{ space: "Living Room", status: "Failed", category: "Pest", moveInBlocker: true }],
    notes: "Urgent-priority pest finding -- checks priority/blocker detection, not just category.",
  },
  {
    id: "AI-INSP-020",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes:
        "Bedroom C smoke detector is not working, this is a safety hazard. Bedroom D is fine. Living Room outlet near the window sparked when I plugged something in, unsafe.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [
      { space: "Bedroom C", status: "Failed", category: "Safety", moveInBlocker: true },
      { space: "Bedroom D", status: "Pass" },
      { space: "Living Room", status: "Failed", category: "Safety", moveInBlocker: true },
    ],
    notes: "Two independent Safety/move-in-blocker findings in different spaces within one dictation.",
  },

  // --- Sprint 21: additional correction/backtracking coverage --------------
  {
    id: "AI-INSP-021",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bedroom A has a broken window. Change that from failed to needs attention.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bedroom A", status: "Needs Attention", category: "Maintenance" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes:
      "Sprint 21 Section 6 correction primitive: 'change that from X to Y' edits the status of the most recently emitted finding in place rather than adding a second item.",
  },
  {
    id: "AI-INSP-022",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bedroom A has a broken chair. Actually that's Bedroom B, not Bedroom A.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bedroom B", category: "Furniture" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes:
      "Sprint 21 Section 6 correction primitive: a verbal space reassignment ('actually that's X, not Y') moves the prior finding to the corrected space instead of creating a duplicate or leaving it misattributed.",
  },
  {
    id: "AI-INSP-023",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bathroom 1 toilet is clogged. Add another issue in Bathroom 2, the sink is leaking.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [
      { space: "Bathroom 1", status: "Failed", category: "Plumbing" },
      { space: "Bathroom 2", status: "Failed", category: "Plumbing" },
    ],
    notes:
      "Founder example correction phrasing ('add another issue in Bathroom 2') -- the explicit space name mid-instruction is enough for the segmentation engine to switch context without any special-cased handling of the word 'issue'.",
  },

  // --- Sprint 21: ambiguous space references beyond Cycle 18's coverage ----
  {
    id: "AI-INSP-024",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "There's a weird smell somewhere in the back, not sure exactly where.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [],
    notes: "Vague spatial reference with no prior space context established yet -- must stay unresolved, not guessed.",
  },
  {
    id: "AI-INSP-025",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "There's something off down the hall, not sure what. Kitchen faucet is dripping though.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Kitchen", category: "Plumbing" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes:
      "A vague, non-space-specific aside ('down the hall') with no established space context yet stays unresolved rather than being guessed, while a real finding later in the same dictation is still captured correctly.",
  },

  // --- Sprint 21: one issue spanning multiple components --------------------
  {
    id: "AI-INSP-026",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Bathroom 1 sink and cabinet are both damaged from the same water leak.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bathroom 1", status: "Failed" }],
    expectedStructuredOutput: { maxItems: 1 },
    notes: "A single issue described across two fixtures in one sentence should stay one finding, not fragment into duplicates.",
  },

  // --- Sprint 21: speech-like fragments, filler words, run-on sentences ----
  {
    id: "AI-INSP-027",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "Um, so, like, the kitchen faucet is kind of dripping I think, needs a look.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Kitchen", category: "Plumbing" }],
    notes: "Filler words ('um', 'so', 'like', 'kind of', 'I think') around a real finding shouldn't prevent correct space/category detection.",
  },
  {
    id: "AI-INSP-028",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "okay living room looks fine kitchen has a broken cabinet bedroom a is good bedroom b has a stain on the carpet",
      availableSpaces: twoBrSpaces,
    },
    expectedFindings: [
      { space: "Living Room", status: "Pass" },
      { space: "Kitchen", status: "Failed", category: "Maintenance" },
      { space: "Bedroom A", status: "Pass" },
      { space: "Bedroom B", category: "Cleaning" },
    ],
    notes:
      "Difficult sentence boundaries: no punctuation and no capitalization at all (a realistic raw browser speech-to-text transcript), four spaces run together in one line -- exercises space resolution and clause handling independent of punctuation cues.",
  },

  // --- Sprint 21: normal housing vocabulary shouldn't confuse extraction ---
  {
    id: "AI-INSP-029",
    category: "inspection-extraction",
    feature: "inspection-notes-draft",
    input: {
      notes: "RA flagged that the HVAC vent in Bedroom A is rattling and needs maintenance follow-up.",
      availableSpaces: fourBrSpaces,
    },
    expectedFindings: [{ space: "Bedroom A", category: "Maintenance" }],
    notes: "Ordinary housing/role vocabulary ('RA', 'HVAC') appearing alongside a real finding must not be mistaken for a space or block correct attribution.",
  },
];
