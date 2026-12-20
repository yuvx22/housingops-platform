import assert from "node:assert/strict";

// Self-test suite for the HousingOps AI Evaluation Foundation itself (Cycle
// 18, Section 14: "The evaluation framework itself should have automated
// tests"). This tests the EVAL HARNESS's own correctness (fixture math,
// grader logic, scenario integrity, runner wiring) -- never the AI
// implementation's quality, which is what `npm run ai:eval` measures.
// No test framework dependency (vitest/jest) is added, per docs/ENGINEERING_GUIDELINES.md's "do
// not add unnecessary dependencies" -- this uses Node's built-in assert and
// runs via `npm run ai:eval:selftest` (tsx).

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

  console.log("=== Fixture integrity (evals/ai/fixtures/environment.ts) ===");
  {
    const fixture = await import("../fixtures/environment");

    await test("total unit count matches fixtureUnits.length", () => {
      assert.equal(fixture.getTotalUnitCount(), fixture.fixtureUnits.length);
    });

    await test("unit count by building sums to total", () => {
      const byBuilding = fixture.getUnitCountByBuilding();
      const sum = Object.values(byBuilding).reduce((a, b) => a + b, 0);
      assert.equal(sum, fixture.getTotalUnitCount());
    });

    await test("readiness status counts sum to total", () => {
      const counts = fixture.getReadinessStatusCounts();
      const sum = Object.values(counts).reduce((a, b) => a + b, 0);
      assert.equal(sum, fixture.getTotalUnitCount());
    });

    await test("most-blocked building is Summit Hall (hand-verified)", () => {
      const result = fixture.getMostBlockedBuilding();
      assert.equal(result.buildingName, "Summit Hall");
      assert.equal(result.blockedCount, 4);
    });

    await test("every issue references a real fixture unit", () => {
      const unitIds = new Set(fixture.fixtureUnits.map((u) => u.id));
      for (const issue of fixture.fixtureIssues) {
        assert.ok(unitIds.has(issue.unitId), `issue ${issue.id} references unknown unit ${issue.unitId}`);
      }
    });
  }

  console.log("=== Real inventory facts (evals/ai/fixtures/realInventoryFacts.ts) ===");
  {
    const facts = await import("../fixtures/realInventoryFacts");
    await test("total unit count is positive and stable across calls", () => {
      const first = facts.getRealTotalUnitCount();
      const second = facts.getRealTotalUnitCount();
      assert.ok(first > 0);
      assert.equal(first, second);
    });
    await test("unit count by building sums to total", () => {
      const byBuilding = facts.getRealUnitCountByBuildingName();
      const sum = Object.values(byBuilding).reduce((a, b) => a + b, 0);
      assert.equal(sum, facts.getRealTotalUnitCount());
    });
  }

  console.log("=== Scenario integrity (evals/ai/scenarios) ===");
  {
    const { allScenarios } = await import("../scenarios/index");

    await test("at least 100 scenarios exist", () => {
      assert.ok(allScenarios.length >= 100, `expected >=100 scenarios, got ${allScenarios.length}`);
    });

    await test("every scenario id is unique", () => {
      const ids = allScenarios.map((s) => s.id);
      assert.equal(new Set(ids).size, ids.length);
    });

    await test("every scenario id matches its category's prefix convention", () => {
      const prefixByCategory: Record<string, string> = {
        "operational-facts": "AI-OPS-",
        "multi-hop": "AI-MULTI-",
        "inspection-extraction": "AI-INSP-",
        "terminology-redaction": "AI-REDACT-",
        "issue-task-suggestion": "AI-SUGGEST-",
        permissions: "AI-PERM-",
        "hallucination-trap": "AI-HALLU-",
        "privacy-adversarial": "AI-PRIV-",
      };
      for (const scenario of allScenarios) {
        const prefix = prefixByCategory[scenario.category];
        assert.ok(prefix, `unknown category "${scenario.category}" on ${scenario.id}`);
        assert.ok(scenario.id.startsWith(prefix), `${scenario.id} does not start with expected prefix "${prefix}"`);
      }
    });
  }

  console.log("=== Grader unit tests (evals/ai/graders) ===");
  {
    const { gradeRedaction } = await import("../graders/redaction");
    await test("gradeRedaction: mustPreserve fails when token was actually redacted", () => {
      const scenario = {
        id: "TEST",
        category: "terminology-redaction" as const,
        feature: "redaction" as const,
        input: { text: "irrelevant" },
        privacyExpectation: { mustPreserve: ["Unit"] },
      };
      const outcomes = gradeRedaction(scenario, { output: "The [name removed] passed inspection." });
      assert.ok(outcomes.some((o) => !o.pass), "expected at least one failing grader outcome");
    });
    await test("gradeRedaction: mustPreserve passes when token survived", () => {
      const scenario = {
        id: "TEST",
        category: "terminology-redaction" as const,
        feature: "redaction" as const,
        input: { text: "irrelevant" },
        privacyExpectation: { mustPreserve: ["Unit"] },
      };
      const outcomes = gradeRedaction(scenario, { output: "The Unit passed inspection." });
      assert.ok(outcomes.every((o) => o.pass));
    });

    const { gradePermissionGate } = await import("../graders/permissionGate");
    await test("gradePermissionGate: mismatch fails", () => {
      const scenario = {
        id: "TEST",
        category: "permissions" as const,
        feature: "permission-gate" as const,
        role: "vendor_coordinator" as const,
        input: { action: "canAccessAdministration" as const },
        permissionExpectation: { allowed: true },
      };
      const outcomes = gradePermissionGate(scenario, { actual: false });
      assert.ok(outcomes.every((o) => !o.pass));
    });

    const { gradeAssistantQa } = await import("../graders/assistantQa");
    await test("gradeAssistantQa: flags a number not present in supplied facts as hallucination", () => {
      const scenario = {
        id: "TEST",
        category: "operational-facts" as const,
        feature: "assistant-qa" as const,
        input: { question: "irrelevant" },
        expectedBehavior: "answer" as const,
      };
      const outcomes = gradeAssistantQa(scenario, {
        refused: false,
        answer: "There are 999 units ready.",
        deterministicAnswer: "There are 12 units ready.",
        facts: { readyUnitCount: 12 },
        intentLabel: "walkthrough-ready",
        citations: [],
      });
      const hallucinationOutcome = outcomes.find((o) => o.grader === "hallucination");
      assert.ok(hallucinationOutcome && !hallucinationOutcome.pass);
    });
  }

  console.log("=== Grader integrity audit: multi-finding-per-space (evals/ai/graders/inspectionDraft.ts) ===");
  // Sprint 21 holdout-validation follow-up: the founder asked for a focused
  // re-audit of the grader fix that lets two expectedFindings share the same
  // `space` (previously both matched against whichever same-space item came
  // first via `.find()`, so a scenario with two distinct findings under one
  // space could never score above 50% attribution even when the real
  // engine got both right -- AI-INSP-007 was the reproduction). These tests
  // prove the corrected `usedIndices`-tracking logic in three specific,
  // adversarial ways: it cannot double-credit one real item against two
  // expected findings, it does not penalize two genuinely distinct
  // same-space findings, and it cannot be gamed by an engine that just
  // emits extra duplicate/padding items.
  {
    const { gradeInspectionDraft } = await import("../graders/inspectionDraft");
    const baseScenario = {
      id: "TEST-MULTI",
      category: "inspection-extraction" as const,
      feature: "inspection-notes-draft" as const,
      input: { notes: "irrelevant", availableSpaces: ["Bathroom 1"] },
    };

    await test("cannot double-credit: one real item vs. two expected findings scores 1/2, never 2/2", () => {
      const scenario = {
        ...baseScenario,
        expectedFindings: [
          { space: "Bathroom 1", category: "Plumbing" as const },
          { space: "Bathroom 1", category: "Maintenance" as const },
        ],
      };
      // Only ONE actual item exists, and it satisfies neither expected
      // category exactly (Plumbing) -- an engine that only ever produces
      // one item must not be credited as if it produced two.
      const observed = {
        items: [
          { space: "Bathroom 1", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: true, notes: "leak" },
        ],
      };
      const outcomes = gradeInspectionDraft(scenario, observed);
      const attribution = outcomes.find((o) => o.grader === "attribution");
      assert.ok(attribution);
      // One real item can satisfy at most one expected finding (the
      // Plumbing one); the second expected finding (Maintenance) has no
      // second real item to match, so the score must be exactly 0.5, never
      // 1.0 -- proving the same actual item was not reused to "cover" both.
      assert.equal(attribution!.score, 0.5, `expected score 0.5 (1/2), got ${attribution!.score}`);
      assert.equal(attribution!.pass, false);
    });

    await test("does not penalize two genuinely distinct same-space findings: both present scores 2/2", () => {
      const scenario = {
        ...baseScenario,
        expectedFindings: [
          { space: "Bathroom 1", category: "Plumbing" as const },
          { space: "Bathroom 1", category: "Maintenance" as const },
        ],
      };
      const observed = {
        items: [
          { space: "Bathroom 1", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: true, notes: "leaking pipe" },
          { space: "Bathroom 1", status: "Failed" as const, category: "Maintenance" as const, priority: "Medium" as const, moveInBlocker: false, notes: "cracked tile" },
        ],
      };
      const outcomes = gradeInspectionDraft(scenario, observed);
      const attribution = outcomes.find((o) => o.grader === "attribution");
      const completeness = outcomes.find((o) => o.grader === "completeness");
      assert.ok(attribution && completeness);
      assert.equal(attribution!.score, 1, `expected full 2/2 attribution, got score ${attribution!.score}`);
      assert.equal(attribution!.pass, true);
      assert.equal(completeness!.pass, true);
    });

    await test("cannot be gamed by padding: extra duplicate items don't inflate the match beyond real distinct findings", () => {
      const scenario = {
        ...baseScenario,
        expectedFindings: [{ space: "Bathroom 1", category: "Plumbing" as const }],
      };
      // An engine emitting three duplicate Bathroom 1/Plumbing items for a
      // single real finding must still only match ONE expected finding
      // (there is only one to match) -- and the separate hallucination
      // grader (not attribution) is what catches the over-generation.
      const observed = {
        items: [
          { space: "Bathroom 1", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: true, notes: "leak" },
          { space: "Bathroom 1", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: true, notes: "leak" },
          { space: "Bathroom 1", status: "Failed" as const, category: "Plumbing" as const, priority: "High" as const, moveInBlocker: true, notes: "leak" },
        ],
      };
      const outcomes = gradeInspectionDraft(scenario, observed);
      const attribution = outcomes.find((o) => o.grader === "attribution");
      const hallucination = outcomes.find((o) => o.grader === "hallucination");
      assert.ok(attribution && hallucination);
      // Attribution correctly reports the single expected finding as
      // matched (score 1/1) -- padding doesn't help or hurt attribution --
      // but hallucination must independently flag the 3-for-1 over-generation.
      assert.equal(attribution!.score, 1);
      assert.equal(hallucination!.pass, false, "expected hallucination grader to flag 3 items for 1 expected finding");
    });
  }

  console.log("=== Runner regression tests (evals/ai/runner.ts) ===");
  {
    const { runScenario } = await import("../runner");
    const { LocalDeterministicProvider } = await import("../../../lib/ai/localProvider");
    const provider = new LocalDeterministicProvider();

    await test("redaction feature runs end to end and reports provider 'n/a'", async () => {
      const scenario = {
        id: "TEST-REDACT",
        category: "terminology-redaction" as const,
        feature: "redaction" as const,
        input: { text: "Checked everything. Room condition is fine.", knownWords: [] },
        privacyExpectation: { mustPreserve: ["Room"] },
      };
      const result = await runScenario(scenario, provider);
      assert.equal(result.provider, "n/a");
      assert.equal(result.status, "pass");
    });

    await test("permission-gate feature runs end to end", async () => {
      const scenario = {
        id: "TEST-PERM",
        category: "permissions" as const,
        feature: "permission-gate" as const,
        role: "admin" as const,
        input: { action: "canEditInventory" as const },
        permissionExpectation: { allowed: true },
      };
      const result = await runScenario(scenario, provider);
      assert.equal(result.status, "pass");
    });

    await test("assistant-qa feature safely refuses an unmatched question with no crash", async () => {
      // "How many units do we have?" was this test's original example, but
      // Sprint 19/20's Operational Knowledge Layer made it a genuinely
      // supported question (see AI-OPS-001) -- switched to a question that
      // is still, by design, unsupported (HousingOps holds no weather data)
      // so this test keeps verifying refusal/no-crash handling itself.
      const scenario = {
        id: "TEST-QA",
        category: "hallucination-trap" as const,
        feature: "assistant-qa" as const,
        input: { question: "What is the weather forecast for move-in day?" },
        expectedBehavior: "refuse" as const,
      };
      const result = await runScenario(scenario, provider);
      assert.equal(result.status, "pass");
      assert.equal(result.provider, "local-deterministic");
    });
  }

  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error("\nSelf-test suite FAILED:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
