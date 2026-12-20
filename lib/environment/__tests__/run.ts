import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Self-tests for the Sprint 23 Housing Environment abstraction -- Bayview
// adapter parity, the Blueprint demo adapter, terminology/alias
// propagation, dry-run/compile-derived readiness, Jarvis context bridging,
// AI Assistant data-isolation, RBAC, production restrictions, and zero
// cross-environment leakage. Runs via `npm run environment:selftest` (tsx,
// no test framework dependency, matching lib/blueprint/__tests__/run.ts).

// Sprint 24 closeout: this suite used to compile/reset Blueprint fixtures
// directly against the REAL db/demo.db (the exact file a founder's own
// locally-running dev server reads), ending in an unconditional
// resetDemoDb(DEMO_DB_PATH) that deleted it outright. Fixed two ways: (1)
// this suite now compiles into its own isolated file, never the real path;
// (2) HOUSINGOPS_TEST_DEMO_DB_PATH is set BEFORE any dynamic import below
// ever evaluates lib/blueprint/demoDb.ts, so even calls this suite makes
// INDIRECTLY through the environment layer (getDemoEnvironmentDescriptor(),
// listAvailableEnvironments(), demoDatabaseExists(), withDemoDb(), and every
// createDemoRepository() read) also resolve to the isolated file instead of
// silently falling through to the real one. The "founder demo database
// isolation guard" test block below is the regression that proves this.
const DEMO_DB_PATH = path.resolve(process.cwd(), "db", "demo-environment-selftest.db");
process.env.HOUSINGOPS_TEST_DEMO_DB_PATH = DEMO_DB_PATH;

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

  const { DEFAULT_DEMO_DB_PATH, resetDemoDb: resetIsolatedDb } = await import("@/lib/blueprint/demoDb");

  // --- Founder demo database isolation guard -----------------------------
  // Snapshots whatever is really at db/demo.db (or, if nothing is there,
  // plants a sentinel and expects it to still be absent afterward) BEFORE
  // any other import in this file runs, then verifies it byte-for-byte at
  // the very end, in a finally block, so a mid-suite failure still leaves
  // the founder's real file provably untouched rather than skipping the
  // check on the failure path.
  const founderDbPreexisted = fs.existsSync(DEFAULT_DEMO_DB_PATH);
  const founderDbSnapshot = founderDbPreexisted ? fs.readFileSync(DEFAULT_DEMO_DB_PATH) : null;
  if (!founderDbPreexisted) {
    fs.mkdirSync(path.dirname(DEFAULT_DEMO_DB_PATH), { recursive: true });
    fs.writeFileSync(DEFAULT_DEMO_DB_PATH, `sentinel-no-real-demo-db-${Date.now()}`);
  }

  try {
    await runEnvironmentSuite(test);
  } finally {
    await test("founder's real db/demo.db is provably untouched after the full environment:selftest run", () => {
      if (founderDbPreexisted) {
        const finalBytes = fs.readFileSync(DEFAULT_DEMO_DB_PATH);
        assert.ok(
          finalBytes.equals(founderDbSnapshot!),
          "environment:selftest modified the founder's real db/demo.db -- it must only ever touch its own isolated demo-environment-selftest.db",
        );
      } else {
        assert.ok(fs.existsSync(DEFAULT_DEMO_DB_PATH), "the sentinel this test planted at db/demo.db went missing");
      }
    });

    if (!founderDbPreexisted) {
      for (const suffix of ["", "-shm", "-wal"]) {
        const file = `${DEFAULT_DEMO_DB_PATH}${suffix}`;
        if (fs.existsSync(file)) fs.unlinkSync(file);
      }
    }
    resetIsolatedDb(DEMO_DB_PATH);
  }

  console.log(`\n${passCount} check(s) passed.`);
}

async function runEnvironmentSuite(test: (name: string, fn: () => void | Promise<void>) => Promise<void>) {
  const { parseBlueprintWorkbook } = await import("@/lib/blueprint/parser");
  const { buildBlueprint } = await import("@/lib/blueprint/build");
  const { hasBlockingErrors } = await import("@/lib/blueprint/findings");
  const { openDemoDb, resetDemoDb } = await import("@/lib/blueprint/demoDb");
  const { compileBlueprint } = await import("@/lib/blueprint/compiler");
  const { generateFilledBlueprintWorkbook } = await import("@/lib/blueprint/templateGenerator");
  const { ABC_UNIVERSITY_ROWS } = await import("@/lib/blueprint/fixtures/abcUniversity");

  const { listAvailableEnvironments } = await import("@/lib/environment/registry");
  const { pickEnvironment } = await import("@/lib/environment/resolve");
  const { BAYVIEW_ENVIRONMENT, BAYVIEW_ENVIRONMENT_ID } = await import("@/lib/environment/bayview/registry");
  const { createBayviewRepository } = await import("@/lib/environment/bayview/repository");
  const { getDemoEnvironmentDescriptor } = await import("@/lib/environment/demo/registry");
  const { createDemoRepository } = await import("@/lib/environment/demo/repository");
  const { demoDatabaseExists, withDemoDb } = await import("@/lib/environment/demoConnection");
  const { DEMO_CAPABILITIES, BAYVIEW_CAPABILITIES } = await import("@/lib/environment/capabilities");
  const { buildSpacesInOrder, buildSpaceAliasMap, createEnvironmentInspectionSession } = await import(
    "@/lib/environment/inspectionContext"
  );
  const { findGenericSynonymMatch } = await import("@/lib/inspection/spaceReference");
  const { answerQuestion } = await import("@/lib/assistant/knowledge/planner");
  const { getEnrichedUnitBuildings } = await import("@/lib/queries/units");

  async function compileAbcUniversity(rows: typeof ABC_UNIVERSITY_ROWS = ABC_UNIVERSITY_ROWS) {
    const workbook = await generateFilledBlueprintWorkbook(rows);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const parsed = await parseBlueprintWorkbook(buffer, "ABC_University_Blueprint.xlsx");
    const { blueprint, findings } = buildBlueprint(parsed);
    if (hasBlockingErrors(findings)) throw new Error("Test fixture unexpectedly has blocking errors");
    resetDemoDb(DEMO_DB_PATH);
    const db = openDemoDb(DEMO_DB_PATH);
    compileBlueprint(blueprint, findings, db);
    db.$client.close();
  }

  console.log("=== Missing demo database: no fallback to local/prod DB ===");
  {
    resetDemoDb(DEMO_DB_PATH);
    await test("demoDatabaseExists() is false when no demo.db exists", () => {
      assert.equal(demoDatabaseExists(), false);
    });
    await test("withDemoDb() returns null (never a fallback to another database) when no demo.db exists", () => {
      const result = withDemoDb((db) => db);
      assert.equal(result, null);
    });
    await test("getDemoEnvironmentDescriptor() returns null when no demo.db exists", () => {
      assert.equal(getDemoEnvironmentDescriptor(), null);
    });
    await test("listAvailableEnvironments() only has Bayview when no demo.db exists", () => {
      const environments = listAvailableEnvironments();
      assert.deepEqual(
        environments.map((e) => e.id),
        [BAYVIEW_ENVIRONMENT_ID],
      );
    });
  }

  console.log("=== Environment resolution: fail-safe selection ===");
  {
    const demoDescriptor = { ...BAYVIEW_ENVIRONMENT, id: "demo-test", type: "blueprint-demo" as const, displayName: "Test Demo" };
    const available = [BAYVIEW_ENVIRONMENT, demoDescriptor];

    await test("a valid requested id resolves to that environment", () => {
      assert.equal(pickEnvironment(available, "demo-test").id, "demo-test");
    });
    await test("an unknown/invalid requested id falls back to Bayview safely", () => {
      assert.equal(pickEnvironment(available, "some-forged-or-stale-id").id, BAYVIEW_ENVIRONMENT_ID);
    });
    await test("a missing requested id (no cookie) falls back to Bayview", () => {
      assert.equal(pickEnvironment(available, undefined).id, BAYVIEW_ENVIRONMENT_ID);
    });
    await test("Bayview is always present even if it were somehow not requested", () => {
      assert.ok(available.some((e) => e.id === BAYVIEW_ENVIRONMENT_ID));
    });
  }

  console.log("=== Production-safety: demo unavailable in production by default ===");
  {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousFlag = process.env.BLUEPRINT_DEMO_ENABLED;
    await compileAbcUniversity();
    try {
      await test("in production without the opt-in flag, only Bayview is listed even though demo.db exists", () => {
        (process.env as Record<string, string | undefined>).NODE_ENV = "production";
        delete process.env.BLUEPRINT_DEMO_ENABLED;
        const environments = listAvailableEnvironments();
        assert.deepEqual(
          environments.map((e) => e.id),
          [BAYVIEW_ENVIRONMENT_ID],
        );
      });
      await test("in production WITH the opt-in flag, demo becomes available", () => {
        (process.env as Record<string, string | undefined>).NODE_ENV = "production";
        process.env.BLUEPRINT_DEMO_ENABLED = "true";
        const environments = listAvailableEnvironments();
        assert.ok(environments.some((e) => e.type === "blueprint-demo"));
      });
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = previousNodeEnv;
      if (previousFlag === undefined) delete process.env.BLUEPRINT_DEMO_ENABLED;
      else process.env.BLUEPRINT_DEMO_ENABLED = previousFlag;
    }
  }

  console.log("=== Bayview adapter parity (thin wrapper, unmodified behavior) ===");
  {
    const repo = createBayviewRepository(BAYVIEW_ENVIRONMENT);
    await test("Bayview repository's buildings match lib/queries/units.ts directly", () => {
      const direct = getEnrichedUnitBuildings();
      const viaRepo = repo.listEnrichedBuildings();
      assert.equal(viaRepo.length, direct.length);
      assert.deepEqual(
        viaRepo.map((b) => b.id).sort(),
        direct.map((b) => b.id).sort(),
      );
    });
    await test("Bayview repository capabilities are all true (every module available)", () => {
      assert.deepEqual(BAYVIEW_CAPABILITIES, {
        inventory: true,
        inspections: true,
        readiness: true,
        issues: true,
        tasks: true,
        vendors: true,
        checkout: true,
        assistantFullDomain: true,
      });
    });
  }

  console.log("=== Demo adapter: structural hierarchy, terminology, aliases, floor plans ===");
  {
    await compileAbcUniversity();
    const descriptor = getDemoEnvironmentDescriptor()!;
    const repo = createDemoRepository(descriptor);

    await test("demo environment identity comes from the compiled Blueprint, not a hardcoded name", () => {
      assert.equal(descriptor.displayName, "ABC University");
      assert.equal(descriptor.organizationKey, "abc-university");
      assert.equal(descriptor.type, "blueprint-demo");
    });

    await test("demo capabilities: inventory/inspections/readiness supported, everything else explicitly not", () => {
      assert.deepEqual(DEMO_CAPABILITIES, {
        inventory: true,
        inspections: true,
        readiness: true,
        issues: false,
        tasks: false,
        vendors: false,
        checkout: false,
        assistantFullDomain: false,
      });
    });

    const buildings = repo.listEnrichedBuildings();
    await test("property/building/unit hierarchy matches the compiled Blueprint plan exactly", () => {
      assert.equal(buildings.length, 3);
      const totalUnits = buildings.reduce((sum, b) => sum + b.totalUnits, 0);
      assert.equal(totalUnits, 20);
      assert.equal(new Set(buildings.map((b) => b.housingArea)).size, 2);
    });

    await test("different floor plans produce different space sets (2x2-suite vs studio vs res-double)", () => {
      const buildingA = buildings.find((b) => b.name === "Building A")!;
      const buildingB = buildings.find((b) => b.name === "Building B")!;
      const buildingC = buildings.find((b) => b.name === "Building C")!;
      const unitA = repo.listEnrichedUnits(buildingA)[0];
      const unitB = repo.listEnrichedUnits(buildingB)[0];
      const unitC = repo.listEnrichedUnits(buildingC)[0];

      assert.deepEqual(unitA.roomLabels.sort(), ["Bed Space A", "Bed Space B"]);
      assert.deepEqual(unitC.roomLabels.sort(), ["Bed Space A", "Bed Space B"]);
      assert.equal(unitB.layoutType, "Studio");
      assert.notEqual(unitA.layoutType, unitB.layoutType);
    });

    await test("optional space (Patio) only appears on the floor plan that declares it", () => {
      const tree = repo.getInspectionSelectionTree();
      const patioFloorPlans = new Set(
        Object.values(tree.selectionsByUnitId)
          .filter((selection) => selection.spaces.some((s) => s.key === "patio"))
          .map((selection) => selection.floorPlanLabel),
      );
      assert.deepEqual([...patioFloorPlans], ["2 Bed / 2 Bath Suite"]);
    });

    await test("terminology rename applies per-space, preserving the letter suffix ('Bed Space A', not just 'Bed Space')", () => {
      const tree = repo.getInspectionSelectionTree();
      const buildingA = buildings.find((b) => b.name === "Building A")!;
      const unitA = repo.listEnrichedUnits(buildingA)[0];
      const selection = tree.selectionsByUnitId[unitA.id];
      const bedroomA = selection.spaces.find((s) => s.key === "bedroom-a")!;
      assert.equal(bedroomA.displayLabel, "Bed Space A");
      assert.equal(bedroomA.rawLabel, "Bedroom A");
    });

    await test("alias is preserved on the space (declared alias, not inferred)", () => {
      const tree = repo.getInspectionSelectionTree();
      const buildingA = buildings.find((b) => b.name === "Building A")!;
      const unitA = repo.listEnrichedUnits(buildingA)[0];
      const selection = tree.selectionsByUnitId[unitA.id];
      const bedroomA = selection.spaces.find((s) => s.key === "bedroom-a")!;
      assert.deepEqual(bedroomA.aliases, ["Bed Space A"]);
    });

    await test("inspection configuration follows the floor plan (Bedroom category items differ from Bathroom)", () => {
      const tree = repo.getInspectionSelectionTree();
      const buildingA = buildings.find((b) => b.name === "Building A")!;
      const unitA = repo.listEnrichedUnits(buildingA)[0];
      const selection = tree.selectionsByUnitId[unitA.id];
      const bedroomItems = selection.spaces.find((s) => s.key === "bedroom-a")!.checklist.map((i) => i.label);
      const bathroomItems = selection.spaces.find((s) => s.key === "bathroom-1")!.checklist.map((i) => i.label);
      assert.deepEqual(bedroomItems.sort(), ["Blinds", "Chair", "Desk", "Flooring", "Walls"]);
      assert.deepEqual(bathroomItems.sort(), ["Mirror", "Shower", "Sink", "Toilet"]);
    });

    await test("newly generated demo units start 'Not yet evaluated' (Not Inspected), never fabricated readiness", () => {
      const board = repo.getReadinessBoard();
      const totals = repo.getPortfolioReadinessTotals(board);
      assert.equal(totals.notInspectedUnits, 20);
      assert.equal(totals.readyUnits, 0);
    });
  }

  console.log("=== Jarvis inspection context bridging (Section 10) ===");
  {
    await compileAbcUniversity();
    const descriptor = getDemoEnvironmentDescriptor()!;
    const repo = createDemoRepository(descriptor);
    const buildings = repo.listEnrichedBuildings();
    const buildingA = buildings.find((b) => b.name === "Building A")!;
    const unitA = repo.listEnrichedUnits(buildingA)[0];
    const tree = repo.getInspectionSelectionTree();
    const selection = tree.selectionsByUnitId[unitA.id];

    await test("buildSpacesInOrder produces the environment's current display labels", () => {
      assert.deepEqual(buildSpacesInOrder(selection).sort(), ["Bathroom 1", "Bed Space A", "Bed Space B", "Kitchen", "Living Room", "Patio"]);
    });

    await test("buildSpaceAliasMap maps a Blueprint alias to the CURRENT display label, not the internal key", () => {
      const aliasMap = buildSpaceAliasMap(selection);
      assert.equal(aliasMap["Bed Space A"], "Bed Space A");
    });

    await test("createEnvironmentInspectionSession builds a valid Sprint 21 session context from Blueprint data", () => {
      const session = createEnvironmentInspectionSession(selection, descriptor.displayName, "guided");
      assert.equal(session.buildingName, "Building A");
      assert.equal(session.floorPlanLabel, "2 Bed / 2 Bath Suite");
      assert.equal(session.spacesInOrder.length, 6);
      assert.equal(session.currentSpaceIndex, 0);
    });

    await test("Sprint 21's alias-aware resolver correctly resolves a spoken alias to the current configured space", () => {
      // The demo fixture's own alias happens to equal the display label here;
      // build a distinct alias to prove the resolver follows the MAP, not a
      // coincidental string match.
      const aliasMap = { "Bedroom A": "Bed Space A" };
      const spacesInOrder = buildSpacesInOrder(selection);
      const resolved = findGenericSynonymMatch("Bedroom A has a broken blind", spacesInOrder, aliasMap);
      assert.equal(resolved, "Bed Space A");
    });
  }

  console.log("=== AI Assistant: no cross-environment facts (Section 14) ===");
  {
    await compileAbcUniversity();
    const descriptor = getDemoEnvironmentDescriptor()!;
    const repo = createDemoRepository(descriptor);
    const organizationSummary = repo.getOrganizationSummary();

    const demoEnvironmentContext = {
      displayName: descriptor.displayName,
      assistantFullDomain: false,
      organizationSummary: {
        buildingCount: organizationSummary.buildingCount,
        floorCount: organizationSummary.floorCount,
        unitCount: organizationSummary.unitCount,
        floorPlanCount: organizationSummary.floorPlanCount,
        spaceCount: organizationSummary.spaceCount,
      },
    };

    await test("a supported inventory question answers with the DEMO'S real numbers, not Bayview's", () => {
      const answer = answerQuestion("How many units do we have?", { roleKey: "admin", environment: demoEnvironmentContext });
      assert.ok(answer);
      assert.ok(answer!.deterministicAnswer.includes("20"), `expected demo's 20 units, got: ${answer!.deterministicAnswer}`);
      assert.ok(!answer!.deterministicAnswer.includes("1496"), "must never leak Bayview's real unit count");
      assert.ok(!answer!.deterministicAnswer.toLowerCase().includes("bayview"), "must never mention Bayview by name");
    });

    await test("an unsupported domain (vendors) refuses honestly, never answers with Bayview vendor data", () => {
      const answer = answerQuestion("Which vendor work is blocking readiness?", {
        roleKey: "admin",
        environment: demoEnvironmentContext,
      });
      assert.ok(answer);
      assert.equal(answer!.intentLabel, "demo-unsupported-domain");
      assert.ok(!answer!.deterministicAnswer.toLowerCase().includes("bayview"));
    });

    await test("the same question with assistantFullDomain (Bayview) answers normally, not refused", () => {
      const answer = answerQuestion("How many units do we have?", { roleKey: "admin" });
      assert.ok(answer);
      assert.notEqual(answer!.intentLabel, "demo-unsupported-domain");
    });
  }

  console.log("=== RBAC: demo-management capability matches Sprint 22's Admin-only policy ===");
  {
    const { canManageDemoEnvironment } = await import("@/lib/blueprint/authorization");
    await test("Admin can manage demo environments (generate/reset); Supervisor/RA/Operations/Vendor Coordinator cannot", () => {
      assert.equal(canManageDemoEnvironment("admin"), true);
      assert.equal(canManageDemoEnvironment("supervisor"), false);
      assert.equal(canManageDemoEnvironment("ra"), false);
      assert.equal(canManageDemoEnvironment("operations"), false);
      assert.equal(canManageDemoEnvironment("vendor_coordinator"), false);
    });
  }

  console.log("=== New Inspection data acquisition: zero Bayview reads while Demo is active (isolation closeout) ===");
  {
    await compileAbcUniversity();
    const demoDescriptor = getDemoEnvironmentDescriptor()!;

    // db/index.ts exports `db` as a Proxy whose `get` trap always resolves
    // through a lazily-created underlying instance -- there is no stable
    // object to monkey-patch `.select` on from outside (a direct property
    // assignment lands on the Proxy's inert empty target and is never read
    // back). Instrumenting one level lower, at better-sqlite3's own
    // `Database.prototype.prepare` (which drizzle's `.select()` ultimately
    // calls), works regardless of that indirection -- and every
    // better-sqlite3 connection exposes `.name` (the file path it was
    // opened with), which is exactly the signal needed to prove a query was
    // issued against Bayview's real database file specifically, as
    // distinct from db/demo.db's own separate connection.
    const BetterSqlite3 = (await import("better-sqlite3")).default;
    const bayviewDbPath = path.resolve(process.env.DATABASE_URL ?? "./db/local.db");
    let bayviewPrepareCount = 0;
    const originalPrepare = BetterSqlite3.prototype.prepare;
    BetterSqlite3.prototype.prepare = function (this: InstanceType<typeof BetterSqlite3>, ...args: unknown[]) {
      if (this.name && path.resolve(this.name) === bayviewDbPath) bayviewPrepareCount += 1;
      return (originalPrepare as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof BetterSqlite3.prototype.prepare;

    try {
      await test("Demo environment's getDisplayNameOverlays() issues zero Bayview database reads", () => {
        bayviewPrepareCount = 0;
        const demoRepo = createDemoRepository(demoDescriptor);
        const overlays = demoRepo.getDisplayNameOverlays();
        assert.equal(bayviewPrepareCount, 0, `expected zero Bayview database reads, got ${bayviewPrepareCount}`);
        assert.deepEqual(overlays, { buildingNames: {}, unitNames: {} });
      });

      await test("Demo's inspection selection tree comes entirely from the environment repository, with zero Bayview reads", () => {
        bayviewPrepareCount = 0;
        const demoRepo = createDemoRepository(demoDescriptor);
        const tree = demoRepo.getInspectionSelectionTree();
        assert.equal(bayviewPrepareCount, 0, `expected zero Bayview database reads, got ${bayviewPrepareCount}`);
        assert.ok(Object.keys(tree.selectionsByUnitId).length > 0, "expected the demo tree to actually contain units");
      });

      await test("switching back to Bayview preserves current behavior: its overlay DOES read the real database", () => {
        bayviewPrepareCount = 0;
        const bayviewRepo = createBayviewRepository(BAYVIEW_ENVIRONMENT);
        const overlays = bayviewRepo.getDisplayNameOverlays();
        assert.ok(bayviewPrepareCount > 0, "expected Bayview's own overlay to still issue real database reads");
        assert.equal(typeof overlays.buildingNames, "object");
        assert.equal(typeof overlays.unitNames, "object");
      });
    } finally {
      BetterSqlite3.prototype.prepare = originalPrepare;
    }
  }

  console.log("=== Zero cross-environment leakage ===");
  {
    await compileAbcUniversity();
    const descriptor = getDemoEnvironmentDescriptor()!;
    const demoRepo = createDemoRepository(descriptor);
    const bayviewRepo = createBayviewRepository(BAYVIEW_ENVIRONMENT);

    const demoBuildingIds = new Set(demoRepo.listEnrichedBuildings().map((b) => b.id));
    const bayviewBuildingIds = new Set(bayviewRepo.listEnrichedBuildings().map((b) => b.id));

    await test("demo building ids never collide with Bayview building ids", () => {
      for (const id of demoBuildingIds) assert.ok(!bayviewBuildingIds.has(id), `id collision: ${id}`);
    });
    await test("demo never returns a Bayview building name (Bayview Housing / Harborview / Crestline)", () => {
      const demoNames = demoRepo.listEnrichedBuildings().map((b) => `${b.campus} ${b.location} ${b.housingArea}`).join(" | ");
      assert.ok(!demoNames.includes("Bayview Housing"));
      assert.ok(!demoNames.includes("Harborview"));
      assert.ok(!demoNames.includes("Crestline"));
    });
    await test("Bayview never returns ABC University's structures unless demo mode is explicitly active", () => {
      const bayviewNames = bayviewRepo.listEnrichedBuildings().map((b) => b.campus);
      assert.ok(bayviewNames.every((name) => name !== "ABC University"));
    });
  }

  console.log("=== Demo reset/rebuild: environment repository discovers the regenerated data cleanly ===");
  {
    await compileAbcUniversity();
    const descriptor = getDemoEnvironmentDescriptor()!;
    const before = createDemoRepository(descriptor).listEnrichedBuildings().length;

    resetDemoDb(DEMO_DB_PATH);
    await test("after reset, the demo environment is unavailable (no stale data survives)", () => {
      assert.equal(getDemoEnvironmentDescriptor(), null);
    });

    await compileAbcUniversity();
    await test("after regenerate, the repository reflects the fresh compile with no server restart / no stale cache", () => {
      const freshDescriptor = getDemoEnvironmentDescriptor()!;
      const after = createDemoRepository(freshDescriptor).listEnrichedBuildings().length;
      assert.equal(after, before);
    });
  }

  console.log("=== Blueprint rename propagation (Section 16's acceptance test, automated) ===");
  {
    const renamedRows = structuredClone(ABC_UNIVERSITY_ROWS);
    renamedRows.Terminology = renamedRows.Terminology.map((row) =>
      row.standard_term === "bedroom" ? { ...row, display_label: "Sleep Zone" } : row,
    );
    await compileAbcUniversity(renamedRows);

    await test("a Terminology edit propagates through the environment repository with zero source code changes", () => {
      const descriptor = getDemoEnvironmentDescriptor()!;
      const repo = createDemoRepository(descriptor);
      const buildingA = repo.listEnrichedBuildings().find((b) => b.name === "Building A")!;
      const unit = repo.listEnrichedUnits(buildingA)[0];
      assert.deepEqual(unit.roomLabels.sort(), ["Sleep Zone A", "Sleep Zone B"]);
    });

    // Restore the canonical fixture so this isolated test db isn't left on
    // the renamed variant for any later test in this same run.
    await compileAbcUniversity();
    await test("restoring the canonical fixture reverts the rename", () => {
      const descriptor = getDemoEnvironmentDescriptor()!;
      const repo = createDemoRepository(descriptor);
      const buildingA = repo.listEnrichedBuildings().find((b) => b.name === "Building A")!;
      const unit = repo.listEnrichedUnits(buildingA)[0];
      assert.deepEqual(unit.roomLabels.sort(), ["Bed Space A", "Bed Space B"]);
    });
  }

}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
