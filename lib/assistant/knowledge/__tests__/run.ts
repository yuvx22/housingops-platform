import assert from "node:assert/strict";

// Self-tests for the Canonical Operational Knowledge Layer itself (Sprint
// 19/20, Section 7: "Add tests proving unauthorized knowledge cannot be
// obtained through AI/tool paths"). This tests the KNOWLEDGE LAYER's own
// correctness and permission boundaries -- not the Assistant's answer
// quality, which evals/ai/ measures. Runs via `npm run knowledge:selftest`
// (tsx, no test framework dependency, matching evals/ai/__tests__/run.ts's
// convention).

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

  console.log("=== Permission matrix (../permissions.ts) ===");
  {
    const { canAccessDomain } = await import("../permissions");

    await test("history domain: admin and supervisor allowed", () => {
      assert.equal(canAccessDomain("admin", "history"), true);
      assert.equal(canAccessDomain("supervisor", "history"), true);
    });
    await test("history domain: ra, operations, vendor_coordinator denied", () => {
      assert.equal(canAccessDomain("ra", "history"), false);
      assert.equal(canAccessDomain("operations", "history"), false);
      assert.equal(canAccessDomain("vendor_coordinator", "history"), false);
    });
    await test("vendors domain: every role allowed (vendor/task-relevant to all)", () => {
      for (const role of ["admin", "supervisor", "operations", "ra", "vendor_coordinator"] as const) {
        assert.equal(canAccessDomain(role, "vendors"), true, `expected vendors accessible for ${role}`);
      }
    });
    await test("inventory domain: vendor_coordinator denied (not vendor/task-relevant)", () => {
      assert.equal(canAccessDomain("vendor_coordinator", "inventory"), false);
    });
    await test("undefined/null role is denied every domain", () => {
      assert.equal(canAccessDomain(undefined, "vendors"), false);
      assert.equal(canAccessDomain(null, "inventory"), false);
    });
  }

  console.log("=== Signal false-positive regressions (../signals.ts) ===");
  {
    const { analyzeQuestion } = await import("../signals");

    await test("'currently' does not trigger the unsupported-concept veto via 'rent'", () => {
      const s = analyzeQuestion("What percentage of units are currently ready?");
      assert.equal(s.mentionsUnsupportedConcept, false);
    });
    await test("'already' does not trigger mentionsReady via substring", () => {
      const s = analyzeQuestion("This has already been logged as a task.");
      assert.equal(s.mentionsReady, false);
    });
    await test("'issued'/'issuing' do not trigger mentionsIssue via substring", () => {
      const s = analyzeQuestion("How many parking permits have been issued this year?");
      assert.equal(s.mentionsIssue, false);
    });
    await test("'almost' does not trigger wantsRanking via 'most' substring", () => {
      const s = analyzeQuestion("We are almost done with the inspection.");
      assert.equal(s.wantsRanking, false);
    });
    await test("'block' still matches inside 'blockers' (deliberate substring exception)", () => {
      const s = analyzeQuestion("Which issues are currently blockers?");
      assert.equal(s.mentionsBlocked, true);
    });
    await test("a real unsupported concept still vetoes", () => {
      const s = analyzeQuestion("What is the average rent for a 2-bedroom unit?");
      assert.equal(s.mentionsUnsupportedConcept, true);
    });
    await test("length guard signal: very long input is still analyzable (planner applies the cutoff, not signals)", () => {
      const s = analyzeQuestion("a".repeat(400));
      assert.equal(s.length, 400);
    });
  }

  console.log("=== Planner routing (../planner.ts) ===");
  {
    const { answerQuestion } = await import("../planner");

    await test("total unit count question routes to inventory.total_units", () => {
      const result = answerQuestion("How many units do we have?", { roleKey: "supervisor" });
      assert.ok(result);
      assert.equal(result!.intentLabel, "inventory.total_units");
    });
    await test("empty question refuses", () => {
      assert.equal(answerQuestion("   ", { roleKey: "supervisor" }), null);
    });
    await test("a question over the length guard refuses regardless of content", () => {
      const result = answerQuestion(`${"filler ".repeat(60)} how many units do we have`, { roleKey: "supervisor" });
      assert.equal(result, null);
    });
    await test("an unsupported-concept question refuses even when it also mentions a real domain", () => {
      const result = answerQuestion("How many residents are currently living in a unit?", { roleKey: "supervisor" });
      assert.equal(result, null);
    });
    await test("a fully unrelated question refuses", () => {
      assert.equal(answerQuestion("What color is the sky?", { roleKey: "supervisor" }), null);
    });
  }

  console.log("=== End-to-end permission enforcement through the planner ===");
  {
    const { answerQuestion } = await import("../planner");

    await test("a history-domain question is blocked for a role the matrix denies (RA), even though it would answer for Admin", () => {
      const asAdmin = answerQuestion("What changed recently?", { roleKey: "admin" });
      const asRa = answerQuestion("What changed recently?", { roleKey: "ra" });
      assert.ok(asAdmin, "expected Admin to receive a real answer");
      assert.equal(asRa, null, "expected RA to be denied the same question");
    });
    await test("a history-domain question is blocked for Vendor Coordinator", () => {
      const result = answerQuestion("What changed recently?", { roleKey: "vendor_coordinator" });
      assert.equal(result, null);
    });
    await test("an inventory-domain question (no restricted domain involved) answers identically regardless of role, among roles the matrix allows", () => {
      const asOperations = answerQuestion("How many units do we have?", { roleKey: "operations" });
      const asRa = answerQuestion("How many units do we have?", { roleKey: "ra" });
      assert.ok(asOperations);
      assert.ok(asRa);
      assert.equal(asOperations!.deterministicAnswer, asRa!.deterministicAnswer);
    });
  }

  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error("\nKnowledge layer self-test suite FAILED:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
