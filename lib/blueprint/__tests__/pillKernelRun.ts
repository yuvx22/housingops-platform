import assert from "node:assert/strict";

// Self-tests for Sprint 25's Pill Kernel Foundation -- the schema/domain
// pieces that don't already have their own dedicated suite:
// dnaValidation.ts's five validators, the organization-ownership
// backfill/single-source-of-truth invariants, the task-assignee model, and
// the building-type contract's two independent declarations staying in
// sync. Runs via `npm run pill:selftest` (tsx, no test framework, matching
// blueprint:selftest / environment:selftest).
//
// Deliberately does NOT re-test anything blueprint:selftest or
// environment:selftest already cover (full workbook parse/compile,
// environment isolation, RBAC demo-management gating) -- this suite is
// scoped to what's new this sprint and has nowhere else to live.

async function main() {
  let passCount = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      passCount += 1;
      console.log(`  ok - ${name}`);
    } catch (error) {
      console.error(`  FAIL - ${name}`);
      throw error;
    }
  }

  const {
    validateRoleDNA,
    validateWorkflowDNA,
    validatePolicyDNA,
    validateCalendarDNA,
    validatePillVersionStatus,
  } = await import("@/lib/blueprint/dnaValidation");
  const { BUILDING_TYPE_VALUES } = await import("@/lib/blueprint/workbookSchema");
  const schema = await import("@/db/schema");
  const { ROOT_ORGANIZATION_ID: inventoryRootOrgId } = await import("@/db/seed/inventory");

  const provenance = { origin: "imported" as const, sourceWorkbook: "test.xlsx", sourceSheet: "Test", sourceRow: 1 };

  console.log("=== Role DNA validation ===");
  test("a valid, recognized role_key produces zero findings", () => {
    const findings = validateRoleDNA([{ roleKey: "ra", enabled: true, provenance }]);
    assert.equal(findings.length, 0);
  });
  test("an unrecognized role_key is an UNKNOWN_ROLE ERROR", () => {
    const findings = validateRoleDNA([{ roleKey: "dean", enabled: true, provenance }]);
    assert.ok(findings.some((f) => f.code === "UNKNOWN_ROLE" && f.severity === "ERROR"));
  });
  test("a duplicate role_key is a DUPLICATE_KEY WARNING", () => {
    const findings = validateRoleDNA([
      { roleKey: "ra", enabled: true, provenance },
      { roleKey: "ra", enabled: true, provenance },
    ]);
    assert.ok(findings.some((f) => f.code === "DUPLICATE_KEY"));
  });

  console.log("=== Workflow DNA validation ===");
  test("a valid workflow produces zero findings", () => {
    const findings = validateWorkflowDNA([
      { key: "std-checkout", displayName: "Standard Checkout", workflowType: "checkout", enabled: true, requiredFields: [], requiresEvidence: false, requiresApproval: false, provenance },
    ]);
    assert.equal(findings.length, 0);
  });
  test("a duplicate workflow key is a DUPLICATE_KEY ERROR", () => {
    const wf = { key: "dup", displayName: "Dup", workflowType: "checkout" as const, enabled: true, requiredFields: [], requiresEvidence: false, requiresApproval: false, provenance };
    const findings = validateWorkflowDNA([wf, wf]);
    assert.ok(findings.some((f) => f.code === "DUPLICATE_KEY" && f.severity === "ERROR"));
  });
  test("an unrecognized workflow_type is an UNKNOWN_WORKFLOW_TYPE ERROR", () => {
    const findings = validateWorkflowDNA([
      { key: "bogus", displayName: "Bogus", workflowType: "orientation" as never, enabled: true, requiredFields: [], requiresEvidence: false, requiresApproval: false, provenance },
    ]);
    assert.ok(findings.some((f) => f.code === "UNKNOWN_WORKFLOW_TYPE"));
  });

  console.log("=== Policy DNA validation ===");
  const workflow = { key: "std-checkout", displayName: "Standard Checkout", workflowType: "checkout" as const, enabled: true, requiredFields: [], requiresEvidence: false, requiresApproval: false, provenance };
  test("a valid policy referencing a real workflow produces zero findings", () => {
    const findings = validatePolicyDNA(
      [{ key: "evidence-required", displayName: "Evidence Required", policyType: "evidence", appliesToWorkflowKey: "std-checkout", rules: {}, provenance }],
      [workflow],
    );
    assert.equal(findings.length, 0);
  });
  test("a policy referencing a nonexistent workflow is an ORPHAN_REFERENCE ERROR", () => {
    const findings = validatePolicyDNA(
      [{ key: "orphan-policy", displayName: "Orphan", policyType: "escalation", appliesToWorkflowKey: "does-not-exist", rules: {}, provenance }],
      [workflow],
    );
    assert.ok(findings.some((f) => f.code === "ORPHAN_REFERENCE" && f.severity === "ERROR"));
  });
  test("an unrecognized policy_type is an UNKNOWN_POLICY_TYPE ERROR", () => {
    const findings = validatePolicyDNA(
      [{ key: "bogus-policy", displayName: "Bogus", policyType: "punitive" as never, rules: {}, provenance }],
      [],
    );
    assert.ok(findings.some((f) => f.code === "UNKNOWN_POLICY_TYPE"));
  });

  console.log("=== Calendar Template + Anchor Dates validation ===");
  const anchor = { key: "fall-2027-move-in", displayName: "Fall 2027 Move-In", date: "2027-08-15", provenance };
  test("a valid milestone relative to a real anchor produces zero findings", () => {
    const findings = validateCalendarDNA(
      [{ key: "keys-ready", displayName: "Keys Ready", trigger: { type: "relative_to_anchor", anchorKey: "fall-2027-move-in", offsetDays: -2 }, provenance }],
      [anchor],
    );
    assert.equal(findings.length, 0);
  });
  test("a malformed (non-ISO) anchor date is a MALFORMED_ANCHOR_DATE ERROR", () => {
    const findings = validateCalendarDNA([], [{ key: "bad-anchor", displayName: "Bad", date: "08/15/2027", provenance }]);
    assert.ok(findings.some((f) => f.code === "MALFORMED_ANCHOR_DATE"));
  });
  test("a milestone referencing a nonexistent anchor is an ORPHAN_REFERENCE ERROR", () => {
    const findings = validateCalendarDNA(
      [{ key: "orphan-milestone", displayName: "Orphan", trigger: { type: "relative_to_anchor", anchorKey: "does-not-exist", offsetDays: 0 }, provenance }],
      [],
    );
    assert.ok(findings.some((f) => f.code === "ORPHAN_REFERENCE"));
  });
  test("a dependency cycle between milestones is a DEPENDENCY_CYCLE ERROR", () => {
    const findings = validateCalendarDNA(
      [
        { key: "a", displayName: "A", trigger: { type: "dependency_gated", dependsOnMilestoneKey: "b" }, provenance },
        { key: "b", displayName: "B", trigger: { type: "dependency_gated", dependsOnMilestoneKey: "a" }, provenance },
      ],
      [],
    );
    assert.ok(findings.some((f) => f.code === "DEPENDENCY_CYCLE"));
  });
  test("a non-cyclic dependency chain produces zero findings", () => {
    const findings = validateCalendarDNA(
      [
        { key: "a", displayName: "A", trigger: { type: "fixed_recurring", month: 8, day: 1 }, provenance },
        { key: "b", displayName: "B", trigger: { type: "dependency_gated", dependsOnMilestoneKey: "a" }, provenance },
      ],
      [],
    );
    assert.equal(findings.length, 0);
  });

  console.log("=== Pill version/status lifecycle validation ===");
  test("'draft' with no timestamps set is valid", () => {
    const findings = validatePillVersionStatus({ status: "draft", approvedAt: null, activatedAt: null, supersededAt: null });
    assert.equal(findings.length, 0);
  });
  test("'active' requires both approvedAt and activatedAt to be set", () => {
    const findings = validatePillVersionStatus({ status: "active", approvedAt: null, activatedAt: null, supersededAt: null });
    assert.ok(findings.length >= 2);
  });
  test("'approved' with activatedAt set (out of order) is rejected", () => {
    const findings = validatePillVersionStatus({ status: "approved", approvedAt: "2027-01-01", activatedAt: "2027-01-02", supersededAt: null });
    assert.ok(findings.some((f) => f.code === "MALFORMED_VERSION_STATUS"));
  });
  test("a fully valid 'superseded' record (all three timestamps set) is valid", () => {
    const findings = validatePillVersionStatus({ status: "superseded", approvedAt: "2027-01-01", activatedAt: "2027-01-02", supersededAt: "2027-06-01" });
    assert.equal(findings.length, 0);
  });

  console.log("=== Organization ownership: single source of truth ===");
  test("ROOT_ORGANIZATION_ID is defined exactly once, re-exported (not redefined) by db/seed/inventory.ts", () => {
    assert.equal(schema.ROOT_ORGANIZATION_ID, "org-bayview-housing");
    assert.equal(inventoryRootOrgId, schema.ROOT_ORGANIZATION_ID);
  });

  console.log("=== Organization ownership: no write path relies on the DB default ===");
  // ROOT_ORGANIZATION_ID is BOTH the column's DB default AND the value every
  // live write path passes explicitly today -- which means a runtime/behavioral
  // test (insert a row, assert its organizationId equals ROOT_ORGANIZATION_ID)
  // cannot tell the difference between "this write path set it on purpose" and
  // "this write path silently fell through to the schema default." Only a
  // source-level check can catch a future edit that deletes the explicit
  // assignment. This is deliberately a tripwire, not a style check: if any of
  // these counts drops, a write path that was supposed to set organizationId
  // explicitly no longer does, and this test must fail loudly.
  {
    const fs = await import("node:fs");
    const path = await import("node:path");
    // Phase 3B added a THIRD explicit form: `organizationId: organizationId`,
    // where the right-hand `organizationId` is lib/environment/operationalDb.ts's
    // withOperationalContext-resolved value (ROOT_ORGANIZATION_ID for
    // Bayview, SIMULATION_ORGANIZATION_ID for Simulation) -- equally
    // explicit as the two hardcoded-constant forms, just resolved per
    // environment instead of hardcoded to one. Deliberately written as
    // `organizationId: organizationId` (not shorthand `organizationId,`) at
    // every one of these call sites specifically so this tripwire can keep
    // counting real write sites unambiguously -- shorthand would also
    // match the unrelated `{ organizationId }` in withOperationalContext's
    // own callback parameter destructuring.
    const EXPLICIT_ORG_ID_PATTERN = /organizationId:\s*(ROOT_ORGANIZATION_ID|demoOrganizationId|organizationId)\b/g;
    const WRITE_PATH_CHECKS: { file: string; table: string; expectedCount: number }[] = [
      { file: "lib/actions/inspections.ts", table: "inspections (Bayview path + Blueprint-demo path)", expectedCount: 2 },
      { file: "lib/actions/issues.ts", table: "issues", expectedCount: 1 },
      { file: "lib/actions/tasks.ts", table: "tasks", expectedCount: 1 },
      { file: "lib/actions/checkout.ts", table: "checkoutRecords", expectedCount: 1 },
      { file: "lib/actions/ai-suggestions.ts", table: "issues + tasks (AI-accepted suggestions)", expectedCount: 2 },
      { file: "db/seed/operations.ts", table: "inspections, issues, tasks, vendors, workOrders", expectedCount: 5 },
      { file: "db/seed/checkout.ts", table: "checkoutRecords", expectedCount: 1 },
    ];
    for (const { file, table, expectedCount } of WRITE_PATH_CHECKS) {
      test(`${file} explicitly sets organizationId on every ${table} insert (${expectedCount} site(s))`, () => {
        const source = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
        const matches = source.match(EXPLICIT_ORG_ID_PATTERN) ?? [];
        assert.equal(
          matches.length,
          expectedCount,
          `expected ${expectedCount} explicit organizationId assignment(s) in ${file}, found ${matches.length} -- ` +
            "a write path may have started relying on the DB default instead of setting organizationId explicitly.",
        );
      });
    }
  }

  console.log("=== Task assignee model ===");
  test("taskStaffValues enum no longer exists on the schema module", () => {
    assert.equal((schema as Record<string, unknown>).taskStaffValues, undefined);
  });
  test("tasks table has both assignedStaffName and a nullable assignedUserId reference column", () => {
    assert.ok("assignedStaffName" in schema.tasks);
    assert.ok("assignedUserId" in schema.tasks);
  });

  console.log("=== Building type contract stays in sync ===");
  test("workbookSchema.ts's BUILDING_TYPE_VALUES matches db/schema.ts's buildingTypeValues exactly", () => {
    assert.deepEqual([...BUILDING_TYPE_VALUES].sort(), [...schema.buildingTypeValues].sort());
  });

  console.log("=== Role Configuration + Pill Version table shapes ===");
  test("role_configurations table has organizationId, roleKey, displayLabel, enabled columns", () => {
    for (const column of ["organizationId", "roleKey", "displayLabel", "enabled"]) {
      assert.ok(column in schema.roleConfigurations, `expected roleConfigurations.${column} to exist`);
    }
  });
  test("pill_versions table has the full lifecycle column set", () => {
    for (const column of ["organizationId", "versionNumber", "status", "approvedAt", "activatedAt", "supersededAt"]) {
      assert.ok(column in schema.pillVersions, `expected pillVersions.${column} to exist`);
    }
  });
  test("pillVersionStatusValues has exactly the six documented lifecycle states", () => {
    assert.deepEqual(
      [...schema.pillVersionStatusValues].sort(),
      ["active", "approved", "draft", "rejected", "superseded", "validating"].sort(),
    );
  });

  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
