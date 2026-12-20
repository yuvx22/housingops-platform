import assert from "node:assert/strict";

// Self-tests for the Sprint 21 Jarvis/Inspection Intelligence Foundation --
// the inspection-session/context model, multi-space segmentation,
// corrections/backtracking, structural validation, and completeness engine.
// This tests those modules' own correctness in isolation; evals/ai/'s
// inspection-extraction category measures the same engine's behavior
// end-to-end through the real AiNotesProvider interface. Runs via
// `npm run inspection:selftest` (tsx, no test framework dependency, matching
// evals/ai/__tests__/run.ts and lib/assistant/knowledge/__tests__/run.ts).

async function main() {
  let passCount = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passCount += 1;
      console.log(`  ok - ${name}`);
    } catch (error) {
      console.error(`  FAIL - ${name}`);
      throw error;
    }
  }

  const FOUR_BR = ["Living Room", "Kitchen", "Bedroom A", "Bedroom B", "Bedroom C", "Bedroom D", "Bathroom 1", "Bathroom 2"];

  console.log("=== Phone-number redaction privacy fix (@/lib/ai/redact.ts) ===");
  {
    const { redactLikelyNames } = await import("@/lib/ai/redact");

    await test("closeout privacy fix: (615)5550122 (parens, no separators) is redacted", () => {
      const output = redactLikelyNames("Text the coordinator at (615)5550122 if the vendor is delayed.", new Set());
      assert.ok(!output.includes("5550122"), `expected the phone number redacted, got "${output}"`);
    });

    await test("fully contiguous 10-digit phone number (no punctuation at all) is redacted", () => {
      const output = redactLikelyNames("Call 6155550122 today.", new Set());
      assert.ok(!output.includes("6155550122"), `expected the phone number redacted, got "${output}"`);
    });

    await test("dash, dot, and space formats all still redact correctly (no regression)", () => {
      assert.ok(!redactLikelyNames("Call 615-555-0122.", new Set()).includes("615-555-0122"));
      assert.ok(!redactLikelyNames("Call 615.555.0122.", new Set()).includes("615.555.0122"));
      assert.ok(!redactLikelyNames("Call 615 555 0122.", new Set()).includes("615 555 0122"));
    });

    await test("short operational identifiers (unit/building/room numbers) are NOT mistaken for phone numbers", () => {
      assert.equal(redactLikelyNames("Unit 204 is ready.", new Set()), "Unit 204 is ready.");
      assert.equal(redactLikelyNames("Building 12 elevator is down.", new Set()), "Building 12 elevator is down.");
      assert.equal(redactLikelyNames("Room 305 needs paint.", new Set()), "Room 305 needs paint.");
    });

    await test("a bare 4-digit year is NOT mistaken for a phone number", () => {
      assert.equal(redactLikelyNames("Reinspection scheduled for 2026.", new Set()), "Reinspection scheduled for 2026.");
    });
  }

  console.log("=== Unified canonical space-reference resolver (../spaceReference.ts) ===");
  {
    const { findSpecificSpaceMatches, findGenericSynonymMatch } = await import("../spaceReference");
    const numberedBaths = ["Living Room", "Kitchen", "Bedroom A", "Bedroom B", "Bathroom 1", "Bathroom 2"];

    await test("recognizes spoken-number form ('bathroom two') as a specific match", () => {
      const matches = findSpecificSpaceMatches("the bathroom two sink is loose", numberedBaths);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, "Bathroom 2");
    });

    await test("recognizes ordinal form ('the second bathroom')", () => {
      const matches = findSpecificSpaceMatches("the second bathroom has a leak", numberedBaths);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, "Bathroom 2");
    });

    await test("recognizes lettered bedroom form ('bedroom c') case-insensitively", () => {
      const matches = findSpecificSpaceMatches("bedroom c door is stuck", ["Bedroom A", "Bedroom B", "Bedroom C"]);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, "Bedroom C");
    });

    await test("flags an explicit-but-invalid lettered instance ('bedroom f') without guessing a real one", () => {
      const matches = findSpecificSpaceMatches("bedroom f has a broken fan", ["Bedroom A", "Bedroom B", "Bedroom C"]);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, null);
    });

    await test("boundary detection and final resolution see the SAME matches for spoken-number text", () => {
      // This is the exact defect the unification fixes: the boundary
      // detector and final resolver used to disagree about whether
      // "bathroom two" was a real space reference at all.
      const text = "bathroom one is fine bathroom two has a leak";
      const matches = findSpecificSpaceMatches(text, numberedBaths);
      assert.equal(matches.length, 2);
      assert.deepEqual(matches.map((m) => m.space), ["Bathroom 1", "Bathroom 2"]);
    });

    await test("does not map a generic term to an alias unless explicitly configured", () => {
      const resolved = findGenericSynonymMatch("the bedroom looks clean", ["Sleeping Space", "Kitchen"]);
      assert.equal(resolved, undefined, "must not invent a bedroom -> Sleeping Space mapping with no configured alias");
    });

    await test("an explicitly configured alias DOES resolve a generic term", () => {
      const resolved = findGenericSynonymMatch("the bedroom looks clean", ["Sleeping Space", "Kitchen"], { bedroom: "Sleeping Space" });
      assert.equal(resolved, "Sleeping Space");
    });

    await test("a bare ambiguous generic term (multiple bedrooms) does not resolve", () => {
      const resolved = findGenericSynonymMatch("the bedroom needs paint", ["Bedroom A", "Bedroom B"]);
      assert.equal(resolved, undefined);
    });

    await test("closeout fix: ordinal resolves against a LETTERED category ('the second bedroom' -> Bedroom B)", () => {
      const matches = findSpecificSpaceMatches("the second bedroom has a hole in the wall", ["Bedroom A", "Bedroom B", "Bedroom C"]);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, "Bedroom B");
    });

    await test("ordinal-to-letter mapping covers first/second/third consistently", () => {
      const spaces = ["Bedroom A", "Bedroom B", "Bedroom C"];
      assert.equal(findSpecificSpaceMatches("the first bedroom is clean", spaces)[0]?.space, "Bedroom A");
      assert.equal(findSpecificSpaceMatches("the third bedroom is clean", spaces)[0]?.space, "Bedroom C");
    });

    await test("ordinal-to-letter mapping does NOT guess when the lettered instances have a gap", () => {
      // Only Bedroom B and Bedroom D exist -- not a contiguous a,b,c... run,
      // so "the second bedroom" is genuinely ambiguous and must not guess.
      const matches = findSpecificSpaceMatches("the second bedroom has a leak", ["Bedroom B", "Bedroom D"]);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].space, null, "expected an invalid/unresolved match, not a guess");
    });

    await test("ordinal-to-letter mapping does not fire for a numbered (digit-keyed) category", () => {
      // Regression guard: bathrooms are digit-keyed, so "the second
      // bathroom" must still resolve via the existing digit path, not be
      // disturbed by the new letter-mapping logic.
      const matches = findSpecificSpaceMatches("the second bathroom has a leak", ["Bathroom 1", "Bathroom 2"]);
      assert.equal(matches[0]?.space, "Bathroom 2");
    });
  }

  console.log("=== Safe correction targeting (../correctionTargeting.ts) ===");
  {
    const { resolveCorrectionTarget } = await import("../correctionTargeting");
    const findings = [
      { space: "Bedroom A", notes: "Bedroom A door is scratched up.", status: "Needs Attention" as const, category: "Paint" as const, priority: "Medium" as const, moveInBlocker: false },
      { space: "Kitchen", notes: "Kitchen faucet is leaking.", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: false },
      { space: "Bedroom B", notes: "Bedroom B is in great shape.", status: "Pass" as const, category: "" as const, priority: "Medium" as const, moveInBlocker: false },
    ];

    await test("correct delayed target: inflected reference phrase matches its finding via token overlap", () => {
      const result = resolveCorrectionTarget(findings, { referencePhrase: "door scratch" });
      assert.deepEqual(result, { type: "resolved", index: 0 });
    });

    await test("wrong-space target: a named space with no matching finding is unresolved, never redirected elsewhere", () => {
      const result = resolveCorrectionTarget(findings, { targetSpace: "bathroom" });
      assert.equal(result.type, "unresolved");
      assert.equal((result as { reason: string }).reason, "no-target-space-match");
    });

    await test("no target: an unmatched reference phrase is unresolved, never falls back to the most recent finding", () => {
      const result = resolveCorrectionTarget(findings, { referencePhrase: "smoke detector" });
      assert.equal(result.type, "unresolved");
      assert.equal((result as { reason: string }).reason, "no-confident-match");
    });

    await test("ambiguous target: a reference phrase overlapping two findings equally is unresolved, not guessed", () => {
      const tiedFindings = [
        { space: "Bedroom A", notes: "Bedroom A closet door is broken.", status: "Failed" as const, category: "Maintenance" as const, priority: "High" as const, moveInBlocker: false },
        { space: "Bedroom B", notes: "Bedroom B closet door is broken.", status: "Failed" as const, category: "Maintenance" as const, priority: "High" as const, moveInBlocker: false },
      ];
      const result = resolveCorrectionTarget(tiedFindings, { referencePhrase: "closet door" });
      assert.equal(result.type, "unresolved");
      assert.equal((result as { reason: string }).reason, "ambiguous");
    });

    await test("safe unresolved fallback: no findings exist at all", () => {
      const result = resolveCorrectionTarget([], { referencePhrase: "anything" });
      assert.equal(result.type, "unresolved");
      assert.equal((result as { reason: string }).reason, "no-findings");
    });

    await test("plain immediate correction with no reference still targets the most recent finding", () => {
      const result = resolveCorrectionTarget(findings);
      assert.deepEqual(result, { type: "resolved", index: 2 });
    });
  }

  console.log("=== Multi-space segmentation (../segmentation.ts) ===");
  {
    const { segmentAndExtract } = await import("../segmentation");

    await test("five-space dictation produces five distinct, correctly attributed findings", () => {
      const { findings } = segmentAndExtract(
        "Living room blinds bent. Kitchen good. Bedroom A missing chair. Bedroom C paint chip near closet. Bathroom one toilet keeps running.",
        FOUR_BR,
      );
      assert.equal(findings.length, 5);
      assert.deepEqual(
        findings.map((f) => f.space),
        ["Living Room", "Kitchen", "Bedroom A", "Bedroom C", "Bathroom 1"],
      );
      assert.equal(findings[1].status, "Pass");
    });

    await test("a clause with no space keyword inherits the running current-space context", () => {
      const { findings } = segmentAndExtract(
        "Kitchen faucet is dripping constantly; also the cabinet door under the sink is broken and won't close.",
        FOUR_BR,
      );
      assert.equal(findings.length, 2);
      assert.ok(findings.every((f) => f.space === "Kitchen"));
    });

    await test("a clause with no established space context and no keyword is unresolved, not guessed", () => {
      const { findings, unresolvedClauses } = segmentAndExtract(
        "Something smells a little off in here, not sure where it's coming from.",
        FOUR_BR,
      );
      assert.equal(findings.length, 0);
      assert.equal(unresolvedClauses.length, 1);
    });

    await test("descriptive 'shared bathroom between X and Y' resolves to the bathroom, not the named bedrooms", () => {
      const { findings } = segmentAndExtract("The shared bathroom between Bedroom C and Bedroom D has a slow drain.", FOUR_BR);
      assert.equal(findings.length, 1);
      assert.equal(findings[0].space, "Bathroom 2");
      assert.equal(findings[0].category, "Plumbing");
    });

    await test("numbered-bathroom collision: two explicitly named bathrooms keep separate findings", () => {
      const { findings } = segmentAndExtract(
        "Bathroom 1 has mold around the shower seal. Bathroom 2 toilet is clogged.",
        FOUR_BR,
      );
      assert.equal(findings.length, 2);
      assert.equal(findings[0].space, "Bathroom 1");
      assert.equal(findings[1].space, "Bathroom 2");
    });
  }

  console.log("=== Negation/contraction normalization (../extraction.ts, ../conditionSignals.ts) ===");
  {
    const { segmentAndExtract } = await import("../segmentation");
    const spaces = ["Living Room", "Kitchen", "Bedroom A", "Bathroom"];

    await test("'isn't working' (gerund negation) registers as Failed", () => {
      const { findings } = segmentAndExtract("Kitchen microwave isnt working.", spaces);
      assert.equal(findings[0]?.status, "Failed");
    });

    await test("'doesn't close' (do-support negation, base verb) registers as Failed", () => {
      const { findings } = segmentAndExtract("Kitchen microwave door doesnt close.", spaces);
      assert.equal(findings[0]?.status, "Failed");
    });

    await test("'won't stop' registers as Failed via the normalized continuous-malfunction pattern", () => {
      const { findings } = segmentAndExtract("Bathroom toilet wont stop running.", spaces);
      assert.equal(findings[0]?.status, "Failed");
    });

    await test("'isn't damaged' preserves polarity -- must NOT be flagged Failed just because 'damaged' appears", () => {
      const { findings } = segmentAndExtract("Bedroom A door isnt damaged at all.", spaces);
      assert.notEqual(findings[0]?.status, "Failed");
    });
  }

  console.log("=== Corrections / backtracking (../corrections.ts, ../segmentation.ts) ===");
  {
    const { segmentAndExtract } = await import("../segmentation");
    const { detectStatusChange, detectSpaceReassignment, isRetractionClause } = await import("../corrections");

    await test("retraction removes the most recently emitted finding", () => {
      const { findings, correctionsApplied } = segmentAndExtract(
        "Bedroom A has a broken chair. Actually wait, ignore that, the chair is fine. Bedroom A closet door is broken though.",
        FOUR_BR,
      );
      assert.equal(findings.length, 1);
      assert.equal(findings[0].category, "Maintenance");
      assert.equal(correctionsApplied.length, 1);
    });

    await test("'scratch that' retracts and the following statement stands alone", () => {
      const { findings } = segmentAndExtract("Kitchen sink is leaking. Scratch that, I already logged that one. Kitchen is otherwise fine.", FOUR_BR);
      assert.equal(findings.length, 1);
      assert.equal(findings[0].status, "Pass");
    });

    await test("detectStatusChange parses 'change that from failed to needs attention' with NO reference (immediate form)", () => {
      const change = detectStatusChange("change that from failed to needs attention", FOUR_BR);
      assert.equal(change?.from, "Failed");
      assert.equal(change?.to, "Needs Attention");
      assert.equal(change?.targetSpace, undefined);
      assert.equal(change?.referencePhrase, undefined, "leftover pronouns ('that') must not become a false content reference");
    });

    await test("detectStatusChange parses a space-referenced 'change the bathroom finding to needs attention'", () => {
      const change = detectStatusChange("change the bathroom finding to needs attention", ["Kitchen", "Bathroom"]);
      assert.equal(change?.to, "Needs Attention");
      assert.equal(change?.targetSpace, "bathroom");
    });

    await test("detectSpaceReassignment parses 'actually that's Bedroom B, not Bedroom A' (immediate form)", () => {
      const reassignment = detectSpaceReassignment("actually that's Bedroom B, not Bedroom A", FOUR_BR);
      assert.equal(reassignment?.to, "Bedroom B");
      assert.equal(reassignment?.from, "Bedroom A");
    });

    await test("isRetractionClause requires a real backtracking cue, not just any mention of 'that'", () => {
      assert.equal(isRetractionClause("Kitchen faucet needs that part replaced."), false);
      assert.equal(isRetractionClause("Scratch that, never mind."), true);
    });

    await test("a status-change correction updates the prior finding in place", () => {
      const { findings } = segmentAndExtract(
        "Bedroom A has a broken window. Change that from failed to needs attention.",
        FOUR_BR,
      );
      assert.equal(findings.length, 1);
      assert.equal(findings[0].status, "Needs Attention");
    });

    await test("a space-referenced status change targets that space even after other findings intervened", () => {
      const { findings } = segmentAndExtract(
        "Bedroom A has a broken window. Kitchen sink is leaking. Change the bedroom a finding to needs attention.",
        FOUR_BR,
      );
      assert.equal(findings.length, 2);
      const bedroomA = findings.find((f) => f.space === "Bedroom A");
      const kitchen = findings.find((f) => f.space === "Kitchen");
      assert.equal(bedroomA?.status, "Needs Attention");
      assert.equal(kitchen?.status, "Failed", "the intervening Kitchen finding must be untouched");
    });

    await test("delayed reassignment targets a finding by content reference, not just the most recent one", () => {
      const { findings } = segmentAndExtract(
        "Bedroom A blinds broken. Kitchen faucet leaking. Actually the blinds issue was Bedroom B.",
        FOUR_BR,
      );
      assert.equal(findings.length, 2);
      const reassigned = findings.find((f) => f.notes.toLowerCase().includes("blinds"));
      const kitchen = findings.find((f) => f.space === "Kitchen");
      assert.equal(reassigned?.space, "Bedroom B", "the blinds finding must move to Bedroom B despite an intervening Kitchen finding");
      assert.equal(kitchen?.space, "Kitchen", "the intervening Kitchen finding must be untouched");
    });

    await test("closeout fix: reassignment tolerates 'X is actually in Y' word order (verb-medial, destination stated last)", () => {
      const { findings } = segmentAndExtract(
        "Kitchen faucet is leaking. Bedroom A closet door is broken. The faucet problem is actually in the bathroom.",
        ["Living Room", "Kitchen", "Bedroom A", "Bathroom"],
      );
      const faucetFinding = findings.find((f) => f.notes.toLowerCase().includes("faucet"));
      assert.equal(faucetFinding?.space, "Bathroom", "single unambiguous bathroom on this floor plan -- must resolve, not stay Kitchen");
    });

    await test("closeout fix: reassignment tolerates 'X was actually in Y' with a spoken-number destination", () => {
      const { findings } = segmentAndExtract(
        "Bathroom 1 mirror is cracked. Kitchen faucet is fine. Update: the mirror problem was actually in bathroom two.",
        ["Kitchen", "Bathroom 1", "Bathroom 2"],
      );
      const mirrorFinding = findings.find((f) => f.notes.toLowerCase().includes("mirror"));
      assert.equal(mirrorFinding?.space, "Bathroom 2");
      assert.equal(findings.find((f) => f.space === "Kitchen")?.status, "Pass", "the intervening Kitchen finding must be untouched");
    });

    await test("closeout fix: reassignment tolerates 'actually move X to Y' (connector word 'to', verb-first order)", () => {
      const { findings } = segmentAndExtract(
        "Kitchen faucet is leaking. Bedroom A closet door is broken. Actually move the faucet problem to bathroom two.",
        ["Kitchen", "Bedroom A", "Bathroom 1", "Bathroom 2"],
      );
      const faucetFinding = findings.find((f) => f.notes.toLowerCase().includes("faucet"));
      assert.equal(faucetFinding?.space, "Bathroom 2");
    });

    await test("ambiguous target: reassignment reference matching two findings equally leaves BOTH untouched (unresolved)", () => {
      const { findings, unresolvedCorrections } = segmentAndExtract(
        "Bedroom A door is broken. Bedroom B door is broken. Actually the door problem is actually in the bathroom.",
        ["Bedroom A", "Bedroom B", "Bathroom"],
      );
      assert.equal(findings.length, 2, "neither ambiguous candidate should be mutated");
      assert.equal(findings.find((f) => f.space === "Bedroom A")?.status, "Failed");
      assert.equal(findings.find((f) => f.space === "Bedroom B")?.status, "Failed");
      assert.ok(unresolvedCorrections.length > 0, "the ambiguous reassignment must be recorded as unresolved");
    });

    await test("no target: a reassignment reference matching no finding is unresolved, findings stay untouched", () => {
      const { findings, unresolvedCorrections } = segmentAndExtract(
        "Kitchen faucet is leaking. Actually the smoke detector problem is actually in the bathroom.",
        ["Kitchen", "Bathroom"],
      );
      assert.equal(findings.length, 1);
      assert.equal(findings[0].space, "Kitchen", "the unrelated Kitchen finding must not be reassigned");
      assert.ok(unresolvedCorrections.length > 0);
    });

    await test("critical invariant: an uncertain correction NEVER mutates the most recent finding", () => {
      // "the smoke detector problem" matches nothing -- the most recent
      // finding (Kitchen) must survive completely unchanged, not be
      // silently reassigned or have its status altered.
      const { findings } = segmentAndExtract(
        "Kitchen faucet is leaking. Actually the smoke detector problem is actually in the bathroom.",
        ["Kitchen", "Bathroom"],
      );
      assert.equal(findings[0].space, "Kitchen");
      assert.equal(findings[0].status, "Failed");
      assert.equal(findings[0].category, "Plumbing");
    });

    await test("a referenced retraction removes a specific earlier finding, not the most recent one", () => {
      const { findings } = segmentAndExtract(
        "Bathroom 2 has mold near the tile. Bedroom D is clean. Actually, disregard the mold comment, I already reported that one separately.",
        FOUR_BR,
      );
      assert.equal(findings.length, 1);
      assert.equal(findings[0].space, "Bedroom D", "Bedroom D's Pass finding must survive; the mold finding two clauses back must be the one removed");
      assert.equal(findings[0].status, "Pass");
    });

    await test("a contrastive conjunction preserves a real finding instead of letting a leading pass claim mask it", () => {
      const { findings } = segmentAndExtract("Bathroom looks fine, but the toilet keeps running.", ["Bathroom"]);
      const failed = findings.find((f) => f.status === "Failed");
      assert.ok(failed, "expected a Failed finding to survive the contrastive conjunction");
      assert.equal(failed?.category, "Plumbing");
    });

    await test("a trailing discourse 'though' with nothing after it does not manufacture an empty second finding", () => {
      const { findings } = segmentAndExtract("Bedroom A closet door is broken though.", FOUR_BR);
      assert.equal(findings.length, 1);
      assert.equal(findings[0].space, "Bedroom A");
    });

    await test("a mid-clause correction marker splits off a real preceding finding instead of swallowing it", () => {
      const { findings } = segmentAndExtract("kitchen sink leaking actually never mind bedroom a door broken", FOUR_BR);
      assert.equal(findings.length, 1);
      assert.equal(findings[0].space, "Bedroom A", "the retracted Kitchen finding must not survive");
    });
  }

  console.log("=== Structural validation (../structuralValidation.ts) ===");
  {
    const { validateFindings } = await import("../structuralValidation");

    await test("a finding referencing a real space passes validation", () => {
      const { valid, invalid } = validateFindings(
        [{ space: "Kitchen", status: "Failed", category: "Plumbing", priority: "High", moveInBlocker: false, notes: "leak" }],
        FOUR_BR,
      );
      assert.equal(valid.length, 1);
      assert.equal(invalid.length, 0);
    });

    await test("a finding referencing an invented space (e.g. 'Bedroom F') is rejected, not silently kept", () => {
      const { valid, invalid } = validateFindings(
        [{ space: "Bedroom F", status: "Failed", category: "Maintenance", priority: "High", moveInBlocker: false, notes: "damage" }],
        FOUR_BR,
      );
      assert.equal(valid.length, 0);
      assert.equal(invalid.length, 1);
      assert.match(invalid[0].reasons[0], /not a real space/);
    });
  }

  console.log("=== Completeness engine (../completeness.ts) ===");
  {
    const { computeCompleteness } = await import("../completeness");
    const template = [
      { id: "kitchen", name: "Kitchen", items: [{ id: "k1", label: "Cleanliness", guidance: "" }, { id: "k2", label: "Damage", guidance: "" }] },
      { id: "bathroom", name: "Bathroom", items: [{ id: "b1", label: "Cleanliness", guidance: "" }] },
    ];

    await test("fully addressed template reports zero gaps", () => {
      const result = computeCompleteness(template, new Set(["Kitchen", "Bathroom"]));
      assert.equal(result.requiredTotal, 3);
      assert.equal(result.verifiedCount, 3);
      assert.equal(result.gaps.length, 0);
    });

    await test("partially addressed template reports the correct gap count and space", () => {
      const result = computeCompleteness(template, new Set(["Kitchen"]));
      assert.equal(result.requiredTotal, 3);
      assert.equal(result.verifiedCount, 2);
      assert.equal(result.gaps.length, 1);
      assert.equal(result.gaps[0].spaceName, "Bathroom");
    });
  }

  console.log("=== Inspection session/context model (../types.ts) ===");
  {
    const { createInspectionSession, currentSpaceName, advanceToNextSpace, jumpToSpace } = await import("../types");

    await test("a new guided session starts at the first space", () => {
      const session = createInspectionSession({
        propertyName: "Bay Point",
        buildingName: "Harbor Hall",
        unitIdentifier: "HARBOR-301",
        floorPlanLabel: "4BR Suite",
        spacesInOrder: FOUR_BR,
        mode: "guided",
      });
      assert.equal(currentSpaceName(session), "Living Room");
    });

    await test("advanceToNextSpace steps forward and stops at the last space", () => {
      let session = createInspectionSession({
        propertyName: "Bay Point",
        buildingName: "Harbor Hall",
        unitIdentifier: "HARBOR-301",
        floorPlanLabel: "4BR Suite",
        spacesInOrder: ["Kitchen", "Bathroom"],
        mode: "guided",
      });
      session = advanceToNextSpace(session);
      assert.equal(currentSpaceName(session), "Bathroom");
      session = advanceToNextSpace(session);
      assert.equal(currentSpaceName(session), "Bathroom");
    });

    await test("jumpToSpace moves the pointer directly to a named space", () => {
      const session = jumpToSpace(
        createInspectionSession({
          propertyName: "Bay Point",
          buildingName: "Harbor Hall",
          unitIdentifier: "HARBOR-301",
          floorPlanLabel: "4BR Suite",
          spacesInOrder: FOUR_BR,
          mode: "rapid",
        }),
        "Bathroom 2",
      );
      assert.equal(currentSpaceName(session), "Bathroom 2");
    });
  }

  console.log("=== Guided vs. rapid mode convergence (../engine.ts) ===");
  {
    const { runInspectionIntelligence } = await import("../engine");
    const { createInspectionSession } = await import("../types");
    const template = FOUR_BR.map((name) => ({ id: name.toLowerCase(), name, items: [{ id: `${name}-i`, label: "Damage", guidance: "" }] }));

    await test("guided mode attributes an unqualified utterance to the current step's space", () => {
      const session = createInspectionSession({
        propertyName: "Bay Point",
        buildingName: "Harbor Hall",
        unitIdentifier: "HARBOR-301",
        floorPlanLabel: "4BR Suite",
        spacesInOrder: FOUR_BR,
        mode: "guided",
      });
      const jumped = { ...session, currentSpaceIndex: FOUR_BR.indexOf("Bedroom B") };
      const draft = runInspectionIntelligence({ context: jumped, transcript: "Broken slat.", template });
      assert.equal(draft.findings.length, 1);
      assert.equal(draft.findings[0].space, "Bedroom B");
    });

    await test("rapid mode on the same unit produces the same structured shape for an explicit multi-space transcript", () => {
      const session = createInspectionSession({
        propertyName: "Bay Point",
        buildingName: "Harbor Hall",
        unitIdentifier: "HARBOR-301",
        floorPlanLabel: "4BR Suite",
        spacesInOrder: FOUR_BR,
        mode: "rapid",
      });
      const draft = runInspectionIntelligence({
        context: session,
        transcript: "Bedroom B has a broken slat. Kitchen is fine.",
        template,
      });
      assert.equal(draft.findings.length, 2);
      assert.ok(draft.findings.every((f) => "id" in f && "confirmed" in f));
      assert.equal(draft.findings.every((f) => f.confirmed === false), true);
    });
  }

  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
