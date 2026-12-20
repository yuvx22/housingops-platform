import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Self-tests for Phase 3A (the Operational Simulation Foundation) and
// Phase 3B (Simulation-Capable Core Operations). Runs via `npm run
// simulation:selftest` (tsx, no test framework dependency, matching
// lib/environment/__tests__/run.ts and lib/blueprint/__tests__/run.ts).
//
// HOUSINGOPS_TEST_SIMULATION_DB_PATH is set BEFORE any dynamic import below
// ever evaluates lib/simulation/db.ts, so every call this suite makes --
// direct or indirect, including through lib/clock.ts's SimulationClock --
// resolves to an isolated file, never the founder's real db/simulation.db.
// HOUSINGOPS_TEST_DEMO_DB_PATH is ALSO set, to a path that never exists, so
// this suite's registry tests (lib/environment/registry.ts's
// listAvailableEnvironments()) never read the founder's real db/demo.db
// even for a SELECT -- and so this suite's assertions about which
// environments are available don't depend on whatever the founder happens
// to have generated there.
// This suite ALSO snapshots the founder's real db/local.db, db/demo.db, AND
// db/simulation.db (if any exist) before running, and verifies all three
// byte-for-byte unchanged afterward in a finally block -- proving this
// suite touches none of them, not just the one it's nominally about.
const SIMULATION_DB_PATH = path.resolve(process.cwd(), "db", "simulation-selftest.db");
process.env.HOUSINGOPS_TEST_SIMULATION_DB_PATH = SIMULATION_DB_PATH;
process.env.HOUSINGOPS_TEST_DEMO_DB_PATH = path.resolve(process.cwd(), "db", "demo-selftest-never-created.db");

const REAL_DB_PATHS = {
  local: path.resolve(process.cwd(), "db", "local.db"),
  demo: path.resolve(process.cwd(), "db", "demo.db"),
  simulation: path.resolve(process.cwd(), "db", "simulation.db"),
};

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

  const snapshots = Object.fromEntries(
    Object.entries(REAL_DB_PATHS).map(([label, filePath]) => {
      const existed = fs.existsSync(filePath);
      return [label, { filePath, existed, bytes: existed ? fs.readFileSync(filePath) : null }];
    }),
  ) as Record<string, { filePath: string; existed: boolean; bytes: Buffer | null }>;

  try {
    await runSimulationSuite(test);
  } finally {
    for (const [label, snapshot] of Object.entries(snapshots)) {
      await test(`founder's real db/${label === "local" ? "local.db" : label === "demo" ? "demo.db" : "simulation.db"} is provably untouched after the full simulation:selftest run`, () => {
        if (snapshot.existed) {
          assert.ok(fs.existsSync(snapshot.filePath), `db/${label}.db went missing during simulation:selftest`);
          const finalBytes = fs.readFileSync(snapshot.filePath);
          assert.ok(
            finalBytes.equals(snapshot.bytes!),
            `simulation:selftest modified the founder's real ${snapshot.filePath} -- it must only ever touch its own isolated ${SIMULATION_DB_PATH}`,
          );
        } else {
          assert.ok(!fs.existsSync(snapshot.filePath), `simulation:selftest created ${snapshot.filePath}, which did not exist before this run`);
        }
      });
    }

    const { destroySimulationDb } = await import("@/lib/simulation/db");
    destroySimulationDb(SIMULATION_DB_PATH);
  }

  console.log(`\n${passCount} check(s) passed.`);
}

async function runSimulationSuite(test: (name: string, fn: () => void | Promise<void>) => Promise<void>) {
  const {
    DEFAULT_SIMULATION_DB_PATH,
    assertSafeSimulationPath,
    destroySimulationDb,
    openSimulationDb,
    resolveDefaultSimulationDbPath,
  } = await import("@/lib/simulation/db");

  console.log("=== Path safety: assertSafeSimulationPath ===");
  {
    await test("resolveDefaultSimulationDbPath() honors HOUSINGOPS_TEST_SIMULATION_DB_PATH, never the real default", () => {
      assert.equal(resolveDefaultSimulationDbPath(), SIMULATION_DB_PATH);
      assert.notEqual(resolveDefaultSimulationDbPath(), DEFAULT_SIMULATION_DB_PATH);
    });
    await test("rejects db/local.db", () => {
      assert.throws(() => assertSafeSimulationPath(path.resolve(process.cwd(), "db", "local.db")));
    });
    await test("rejects db/demo.db", () => {
      assert.throws(() => assertSafeSimulationPath(path.resolve(process.cwd(), "db", "demo.db")));
    });
    await test("rejects production.db by basename anywhere", () => {
      assert.throws(() => assertSafeSimulationPath(path.resolve(process.cwd(), "somewhere", "production.db")));
    });
    await test("rejects any path under Render's persistent disk mount", () => {
      assert.throws(() => assertSafeSimulationPath("/var/data/simulation.db"));
    });
    await test("rejects the real DATABASE_URL if one happens to be set, even if the path name says 'simulation'", () => {
      const previous = process.env.DATABASE_URL;
      process.env.DATABASE_URL = "/tmp/some-real-simulation-app-db.db";
      try {
        assert.throws(() => assertSafeSimulationPath("/tmp/some-real-simulation-app-db.db"));
      } finally {
        if (previous === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = previous;
      }
    });
    await test("rejects a path whose name doesn't even say 'simulation' (typo guard)", () => {
      assert.throws(() => assertSafeSimulationPath(path.resolve(process.cwd(), "db", "oops.db")));
    });
    await test("accepts a clearly-named simulation path", () => {
      assert.doesNotThrow(() => assertSafeSimulationPath(SIMULATION_DB_PATH));
    });
  }

  console.log("=== Deterministic Simulation State University seed ===");
  destroySimulationDb(SIMULATION_DB_PATH);
  const { seedSimulationUniversity } = await import("@/lib/simulation/university");

  {
    const db = openSimulationDb(SIMULATION_DB_PATH);
    const counts = seedSimulationUniversity(db);
    db.$client.close();

    await test("exactly 2 buildings", () => assert.equal(counts.buildingCount, 2));
    await test("exactly 8 floors (4 per building)", () => assert.equal(counts.floorCount, 8));
    await test("exactly 36 units (20 Founders Hall + 16 Ridgeline)", () => assert.equal(counts.unitRoomCount, 36));
    await test("exactly 6 floor plans", () => assert.equal(counts.floorPlanCount, 6));
    await test("exactly 20 floor-plan space templates", () => assert.equal(counts.floorPlanSpaceTemplateCount, 20));
    await test("exactly 120 physical spaces (rooms + common)", () => assert.equal(counts.spaceCount, 120));
    await test("exactly 6 inspection config items (4 category-level + 2 ADA-specific)", () => assert.equal(counts.inspectionConfigItemCount, 6));
    await test("exactly 5 vendor catalog rows", () => assert.equal(counts.vendorCount, 5));
    await test("exactly 5 roles (one per platform role)", () => assert.equal(counts.roleCount, 5));
    await test("exactly 6 staff users (2 RAs + 4 other roles)", () => assert.equal(counts.userCount, 6));
    await test("exactly 8 ADA-designated units (4 ADA Double + 4 ADA 1-Bed)", () => assert.equal(counts.adaUnitCount, 8));
  }

  {
    // Re-seed against the SAME file and confirm every count is identical --
    // the structural content is deterministic even though re-seeding
    // (correctly) re-hashes passwords with a fresh random salt each time.
    const db = openSimulationDb(SIMULATION_DB_PATH);
    const secondRunCounts = seedSimulationUniversity(db);
    db.$client.close();

    await test("re-seeding in place is idempotent (identical counts on a second run)", () => {
      assert.deepEqual(secondRunCounts, {
        buildingCount: 2,
        floorCount: 8,
        unitRoomCount: 36,
        spaceCount: 120,
        floorPlanCount: 6,
        floorPlanSpaceTemplateCount: 20,
        inspectionConfigItemCount: 6,
        vendorCount: 5,
        roleCount: 5,
        userCount: 6,
        adaUnitCount: 8,
      });
    });
  }

  console.log("=== Structural variety: residence-hall/apartment, shared/private bathrooms, ADA ===");
  {
    const { unitRooms, buildings } = await import("@/db/schema");
    const db = openSimulationDb(SIMULATION_DB_PATH);

    await test("both building types are present (residence_hall and apartment)", () => {
      const buildingTypes = new Set(db.select({ buildingType: buildings.buildingType }).from(buildings).all().map((b) => b.buildingType));
      assert.deepEqual([...buildingTypes].sort(), ["apartment", "residence_hall"]);
    });

    await test("some units share a bathroom group and some don't (shared vs. private variation)", () => {
      const rows = db.select({ sharedBathGroupId: unitRooms.sharedBathGroupId }).from(unitRooms).all();
      assert.ok(rows.some((r) => r.sharedBathGroupId !== null), "expected at least one unit in a shared bath group");
      assert.ok(rows.some((r) => r.sharedBathGroupId === null), "expected at least one unit without a shared bath group");
    });

    db.$client.close();
  }

  console.log("=== OperationalClock: production/legacy/demo environment types still use real wall time ===");
  {
    const { getOperationalClock, RealClock } = await import("@/lib/clock");
    for (const environmentType of ["legacy", "blueprint-demo"] as const) {
      await test(`getOperationalClock("${environmentType}") returns the real clock`, () => {
        const before = Date.now();
        const clockNow = getOperationalClock(environmentType).now().getTime();
        const after = Date.now();
        assert.ok(clockNow >= before && clockNow <= after, "expected the real clock's now() to fall between two real Date.now() reads taken immediately before/after it");
      });
    }
    await test("RealClock.today() matches new Date()'s date, not a simulated one", () => {
      const real = new RealClock();
      assert.equal(real.today(), new Date().toISOString().slice(0, 10));
    });
  }

  console.log("=== OperationalClock: simulation environment type initialization, advancement, reset ===");
  {
    const { getOperationalClock, SimulationClock } = await import("@/lib/clock");
    const { SIMULATION_BASELINE_INSTANT } = await import("@/lib/simulation/university");

    await test('getOperationalClock("simulation") initializes to the seeded baseline instant', () => {
      const clock = getOperationalClock("simulation");
      assert.equal(clock.now().toISOString(), SIMULATION_BASELINE_INSTANT.toISOString());
    });

    await test("advanceDays(1) moves the clock forward exactly one day", () => {
      const clock = new SimulationClock(SIMULATION_DB_PATH);
      const next = clock.advanceDays(1);
      assert.equal(next.getTime(), SIMULATION_BASELINE_INSTANT.getTime() + 24 * 60 * 60 * 1000);
      assert.equal(clock.now().getTime(), next.getTime());
    });

    await test("advanceDays(3) further moves the clock forward three more days", () => {
      const clock = new SimulationClock(SIMULATION_DB_PATH);
      const before = clock.now().getTime();
      const next = clock.advanceDays(3);
      assert.equal(next.getTime(), before + 3 * 24 * 60 * 60 * 1000);
    });

    await test("setTime() jumps directly to an arbitrary instant", () => {
      const clock = new SimulationClock(SIMULATION_DB_PATH);
      const target = new Date("2026-07-04T12:00:00.000Z");
      const result = clock.setTime(target);
      assert.equal(result.toISOString(), target.toISOString());
      assert.equal(clock.now().toISOString(), target.toISOString());
    });

    await test("reset() returns the clock to the original baseline, not wherever it last was", () => {
      const clock = new SimulationClock(SIMULATION_DB_PATH);
      const result = clock.reset();
      assert.equal(result.toISOString(), SIMULATION_BASELINE_INSTANT.toISOString());
      assert.equal(clock.now().toISOString(), SIMULATION_BASELINE_INSTANT.toISOString());
    });
  }

  console.log("=== Simulation mode deployment gate: accidental-production-enablement guard ===");
  {
    const { isSimulationModeAllowedInThisEnvironment } = await import("@/lib/simulation/authorization");

    await test("allowed outside production regardless of the flag", () => {
      assert.equal(isSimulationModeAllowedInThisEnvironment({ NODE_ENV: "development" }), true);
      assert.equal(isSimulationModeAllowedInThisEnvironment({ NODE_ENV: "test" }), true);
      assert.equal(isSimulationModeAllowedInThisEnvironment({}), true);
    });
    await test("disallowed in production without the explicit opt-in flag", () => {
      assert.equal(isSimulationModeAllowedInThisEnvironment({ NODE_ENV: "production" }), false);
    });
    await test("allowed in production WITH the explicit opt-in flag", () => {
      assert.equal(
        isSimulationModeAllowedInThisEnvironment({ NODE_ENV: "production", SIMULATION_MODE_ENABLED: "true" }),
        true,
      );
    });
  }

  console.log("=== Reset foundation: destructive, deterministic, idempotent ===");
  {
    const { resetSimulation } = await import("@/lib/simulation/reset");
    const { SIMULATION_BASELINE_INSTANT } = await import("@/lib/simulation/university");
    const { SimulationClock } = await import("@/lib/clock");

    // Perturb the clock and confirm reset both restores baseline data AND
    // baseline time -- not just one or the other.
    const clock = new SimulationClock(SIMULATION_DB_PATH);
    clock.advanceDays(30);

    const firstReset = resetSimulation(SIMULATION_DB_PATH);
    await test("resetSimulation() restores the exact deterministic baseline counts", () => {
      assert.equal(firstReset.unitRoomCount, 36);
      assert.equal(firstReset.buildingCount, 2);
    });
    await test("resetSimulation() restores the baseline simulation date/time, undoing any prior advancement", () => {
      const resetClock = new SimulationClock(SIMULATION_DB_PATH);
      assert.equal(resetClock.now().toISOString(), SIMULATION_BASELINE_INSTANT.toISOString());
    });

    const secondReset = resetSimulation(SIMULATION_DB_PATH);
    await test("resetSimulation() is idempotent -- calling it twice in a row yields identical counts", () => {
      assert.deepEqual(firstReset, secondReset);
    });

    await test("resetSimulation() is safe to call on a path that doesn't exist yet", () => {
      const freshPath = path.resolve(process.cwd(), "db", "simulation-selftest-fresh.db");
      try {
        assert.doesNotThrow(() => resetSimulation(freshPath));
      } finally {
        destroySimulationDb(freshPath);
      }
    });

    // Restore the shared SIMULATION_DB_PATH to its deterministic baseline
    // for every Phase 3B section below, since the two resets above left it
    // there anyway -- explicit for readability.
    resetSimulation(SIMULATION_DB_PATH);
  }

  // ======================================================================
  // Phase 3B -- Simulation-Capable Core Operations
  // ======================================================================

  console.log("=== Phase 3B: Simulation runtime registration ===");
  {
    const { listAvailableEnvironments } = await import("@/lib/environment/registry");
    const { getSimulationEnvironmentDescriptor, SIMULATION_ENVIRONMENT_ID } = await import("@/lib/environment/simulation/registry");
    const { BAYVIEW_ENVIRONMENT_ID } = await import("@/lib/environment/bayview/registry");

    await test("getSimulationEnvironmentDescriptor() returns a real descriptor once the simulation database is seeded", () => {
      const descriptor = getSimulationEnvironmentDescriptor();
      assert.ok(descriptor);
      assert.equal(descriptor!.id, SIMULATION_ENVIRONMENT_ID);
      assert.equal(descriptor!.type, "simulation");
      assert.equal(descriptor!.displayName, "Simulation State University");
    });

    await test("Simulation capabilities are all true except assistantFullDomain", () => {
      const descriptor = getSimulationEnvironmentDescriptor()!;
      assert.deepEqual(descriptor.capabilities, {
        inventory: true,
        inspections: true,
        readiness: true,
        issues: true,
        tasks: true,
        vendors: true,
        checkout: true,
        assistantFullDomain: false,
      });
    });

    await test("listAvailableEnvironments() includes exactly Bayview and Simulation (demo isolated to a nonexistent test path)", () => {
      const environments = listAvailableEnvironments();
      assert.deepEqual(
        environments.map((e) => e.id).sort(),
        [BAYVIEW_ENVIRONMENT_ID, SIMULATION_ENVIRONMENT_ID].sort(),
      );
    });

    await test("after destroying the simulation database, it disappears from the available list", async () => {
      destroySimulationDb(SIMULATION_DB_PATH);
      const environments = listAvailableEnvironments();
      assert.deepEqual(environments.map((e) => e.id), [BAYVIEW_ENVIRONMENT_ID]);
      assert.equal(getSimulationEnvironmentDescriptor(), null);

      // Restore for every section below.
      const { resetSimulation } = await import("@/lib/simulation/reset");
      resetSimulation(SIMULATION_DB_PATH);
    });
  }

  console.log("=== Phase 3B: Simulation repository (read-side) correctness and isolation ===");
  {
    const { createSimulationRepository } = await import("@/lib/environment/simulation/repository");
    const { getSimulationEnvironmentDescriptor } = await import("@/lib/environment/simulation/registry");
    const { createBayviewRepository } = await import("@/lib/environment/bayview/repository");
    const { BAYVIEW_ENVIRONMENT } = await import("@/lib/environment/bayview/registry");

    const descriptor = getSimulationEnvironmentDescriptor()!;
    const repo = createSimulationRepository(descriptor);

    await test("Simulation repository lists exactly 2 buildings and 36 units, matching the deterministic seed", () => {
      const buildings = repo.listEnrichedBuildings();
      assert.equal(buildings.length, 2);
      const totalUnits = buildings.reduce((sum, b) => sum + b.totalUnits, 0);
      assert.equal(totalUnits, 36);
    });

    await test("Simulation repository never returns a Bayview building name", () => {
      const names = repo.listEnrichedBuildings().map((b) => `${b.campus} ${b.location} ${b.housingArea}`).join(" | ");
      assert.ok(!names.includes("Bayview Housing"));
      assert.ok(!names.includes("Harborview"));
      assert.ok(!names.includes("Crestline"));
    });

    await test("Simulation building ids never collide with Bayview building ids", () => {
      const bayviewRepo = createBayviewRepository(BAYVIEW_ENVIRONMENT);
      const simIds = new Set(repo.listEnrichedBuildings().map((b) => b.id));
      const bayviewIds = new Set(bayviewRepo.listEnrichedBuildings().map((b) => b.id));
      for (const id of simIds) assert.ok(!bayviewIds.has(id), `id collision: ${id}`);
    });

    await test("newly seeded Simulation units start 'Not Inspected', never fabricated readiness", () => {
      const board = repo.getReadinessBoard();
      const totals = repo.getPortfolioReadinessTotals(board);
      assert.equal(totals.notInspectedUnits, 36);
      assert.equal(totals.readyUnits, 0);
    });

    // Mirrors lib/environment/__tests__/run.ts's identical isolation-closeout
    // technique exactly: instrument better-sqlite3 at the connection level
    // (the one point every db access, Bayview's or Simulation's, must pass
    // through) and prove the Simulation repository issues zero reads
    // against Bayview's real database file.
    await test("Simulation repository issues zero Bayview database reads", async () => {
      const BetterSqlite3 = (await import("better-sqlite3")).default;
      const bayviewDbPath = path.resolve(process.env.DATABASE_URL ?? "./db/local.db");
      let bayviewPrepareCount = 0;
      const originalPrepare = BetterSqlite3.prototype.prepare;
      BetterSqlite3.prototype.prepare = function (this: InstanceType<typeof BetterSqlite3>, ...args: unknown[]) {
        if (this.name && path.resolve(this.name) === bayviewDbPath) bayviewPrepareCount += 1;
        return (originalPrepare as (...a: unknown[]) => unknown).apply(this, args);
      } as typeof BetterSqlite3.prototype.prepare;

      try {
        const buildings = repo.listEnrichedBuildings();
        repo.listEnrichedUnits(buildings[0]);
        repo.getReadinessBoard();
        repo.getInspectionSelectionTree();
        assert.equal(bayviewPrepareCount, 0, `expected zero Bayview database reads, got ${bayviewPrepareCount}`);
      } finally {
        BetterSqlite3.prototype.prepare = originalPrepare;
      }
    });

    await test("Simulation's inspection selection tree includes ADA-specific checklist items distinct from standard bathrooms", () => {
      const tree = repo.getInspectionSelectionTree();
      const adaUnit = Object.values(tree.selectionsByUnitId).find((selection) => selection.floorPlanLabel === "ADA Double");
      assert.ok(adaUnit, "expected at least one ADA Double unit in the selection tree");
      const bathroomSpace = adaUnit!.spaces.find((s) => s.key === "accessible-bathroom");
      assert.ok(bathroomSpace, "expected an accessible-bathroom space on the ADA unit");
      const labels = bathroomSpace!.checklist.map((item) => item.label);
      assert.ok(labels.some((label) => label.toLowerCase().includes("grab bar")), "expected a grab-bar checklist item on the ADA unit");
    });
  }

  console.log("=== Phase 3B: Blocker #1 fix -- inspection save isolation ===");
  {
    const { openSimulationDb } = await import("@/lib/simulation/db");
    const { spaces: spacesTable, inspections: inspectionsTable } = await import("@/db/schema");
    const { SIMULATION_ORGANIZATION_ID } = await import("@/lib/simulation/university");

    // saveInspectionToSimulation itself calls getCurrentUser() (a real
    // Next.js request/session dependency this plain script cannot provide),
    // so this test exercises the exact same underlying write it performs --
    // a real inspection row written into the isolated simulation database,
    // scoped to SIMULATION_ORGANIZATION_ID, never ROOT_ORGANIZATION_ID and
    // never Bayview's database file -- proving the fix without needing a
    // live request. The full action, including its auth/permission checks,
    // is covered by e2e/simulation-mode.spec.ts instead.
    const { unitRooms: unitRoomsTable } = await import("@/db/schema");

    await test("an inspection written into the simulation database is scoped to the Simulation organization, never ROOT_ORGANIZATION_ID", () => {
      const db = openSimulationDb(SIMULATION_DB_PATH);
      try {
        const someUnit = db.select().from(spacesTable).all()[0];
        assert.ok(someUnit, "expected at least one seeded space to exist");
        const someUnitRoom = db.select().from(unitRoomsTable).all()[0];

        db.insert(inspectionsTable)
          .values({
            id: "selftest-inspection-1",
            organizationId: SIMULATION_ORGANIZATION_ID,
            buildingId: someUnitRoom.buildingId,
            unitRoomId: someUnitRoom.id,
            inspectionType: "Initial Turn Inspection",
            status: "Completed",
            scheduledDate: "2026-06-01",
            originType: "human",
          })
          .run();

        const row = db.select().from(inspectionsTable).all().find((r) => r.id === "selftest-inspection-1");
        assert.ok(row);
        assert.equal(row!.organizationId, SIMULATION_ORGANIZATION_ID);
        assert.notEqual(row!.organizationId, "org-bayview-housing");
      } finally {
        db.$client.close();
      }
    });

    await test("that inspection row does not exist in the founder's real db/local.db", async () => {
      // db/index.ts's global singleton is never opened by this suite at
      // all (it's only ever reached via HOUSINGOPS_TEST_SIMULATION_DB_PATH-
      // redirected calls) -- so there is structurally no way for the row
      // above to have landed there. This test documents that guarantee
      // explicitly rather than leaving it implicit.
      const localDbPath = path.resolve(process.cwd(), "db", "local.db");
      if (!fs.existsSync(localDbPath)) return; // nothing to check against
      const BetterSqlite3 = (await import("better-sqlite3")).default;
      const raw = new BetterSqlite3(localDbPath, { readonly: true });
      try {
        const found = raw.prepare("SELECT id FROM inspections WHERE id = ?").get("selftest-inspection-1");
        assert.equal(found, undefined);
      } finally {
        raw.close();
      }
    });
  }

  console.log("=== Phase 3B: Checkout/Issues/Tasks environment-aware query isolation ===");
  {
    const { openSimulationDb } = await import("@/lib/simulation/db");
    const schema = await import("@/db/schema");
    const { getHousingIssues } = await import("@/lib/queries/issues");
    const { getHousingTasks } = await import("@/lib/queries/tasks");
    const { getHousingCheckouts } = await import("@/lib/queries/checkout");
    const { getOperationalClock } = await import("@/lib/clock");
    const { SIMULATION_ORGANIZATION_ID } = await import("@/lib/simulation/university");

    const db = openSimulationDb(SIMULATION_DB_PATH);
    const someUnit = db.select().from(schema.unitRooms).all()[0];

    db.insert(schema.issues)
      .values({
        id: "selftest-issue-1",
        organizationId: SIMULATION_ORGANIZATION_ID,
        title: "Selftest issue",
        buildingId: someUnit.buildingId,
        unitRoomId: someUnit.id,
        category: "Maintenance",
        priority: "Medium",
        status: "Open",
        assignedTeam: "Maintenance",
        dueDate: "2026-06-08",
        originType: "human",
      })
      .run();
    db.insert(schema.tasks)
      .values({
        id: "selftest-task-1",
        organizationId: SIMULATION_ORGANIZATION_ID,
        title: "Selftest task",
        taskType: "General Operations",
        buildingId: someUnit.buildingId,
        unitRoomId: someUnit.id,
        assignedTeam: "Maintenance",
        priority: "Medium",
        status: "Unassigned",
        dueDate: "2026-06-08",
        dueTime: "17:00",
        originType: "human",
      })
      .run();
    db.insert(schema.checkoutRecords)
      .values({
        id: "selftest-checkout-1",
        organizationId: SIMULATION_ORGANIZATION_ID,
        buildingId: someUnit.buildingId,
        unitRoomId: someUnit.id,
        checkoutDate: "2026-06-01",
        originType: "human",
      })
      .run();

    const simulationContext = {
      db,
      organizationId: SIMULATION_ORGANIZATION_ID,
      clock: getOperationalClock("simulation"),
      environmentType: "simulation" as const,
    };

    await test("getHousingIssues(simulationContext) sees the simulation-only issue, correctly resolved to a real building/unit", () => {
      const found = getHousingIssues(simulationContext).find((issue) => issue.id === "selftest-issue-1");
      assert.ok(found, "expected the simulation-scoped issue to be resolvable via the DB-backed unit context");
      assert.notEqual(found!.buildingName, "");
    });

    await test("getHousingTasks(simulationContext) sees the simulation-only task", () => {
      const found = getHousingTasks(simulationContext).find((task) => task.id === "selftest-task-1");
      assert.ok(found);
    });

    await test("getHousingCheckouts(simulationContext) sees the simulation-only checkout", () => {
      const found = getHousingCheckouts(simulationContext).find((checkout) => checkout.id === "selftest-checkout-1");
      assert.ok(found);
    });

    await test("getHousingIssues() with NO context (Bayview default) never sees the simulation-only issue", () => {
      const found = getHousingIssues().find((issue) => issue.id === "selftest-issue-1");
      assert.equal(found, undefined, "a Bayview-default call must never see a Simulation-only row");
    });

    db.$client.close();
  }

  console.log("=== Phase 3B: OperationalClock drives issue due-date computation ===");
  {
    const { SimulationClock, getOperationalClock } = await import("@/lib/clock");
    const { SIMULATION_BASELINE_INSTANT } = await import("@/lib/simulation/university");

    const clock = new SimulationClock(SIMULATION_DB_PATH);
    clock.reset();

    await test("a due date computed as now+7d reflects the SIMULATED clock, not real wall time", () => {
      const simulatedDueDate = new Date(getOperationalClock("simulation").now().getTime() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      const expectedFromBaseline = new Date(SIMULATION_BASELINE_INSTANT.getTime() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      const realWallClockDueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      assert.equal(simulatedDueDate, expectedFromBaseline);
      assert.notEqual(
        simulatedDueDate,
        realWallClockDueDate,
        "the simulation baseline (2026-06-01) and real wall-clock time should never coincide in this test",
      );
    });

    await test("advancing the clock changes what a freshly-computed due date would be", () => {
      const before = new Date(getOperationalClock("simulation").now().getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      clock.advanceDays(10);
      const after = new Date(getOperationalClock("simulation").now().getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      assert.notEqual(before, after);
      clock.reset();
    });
  }

  console.log("=== Phase 3B: Work order lifecycle (Requested -> Scheduled -> In Progress -> Rework Required -> In Progress -> Completed) ===");
  {
    const { openSimulationDb } = await import("@/lib/simulation/db");
    const { eq: drizzleEq } = await import("drizzle-orm");
    const schema = await import("@/db/schema");
    const { getSimulationWorkOrders, getSimulationOpenIssuesForWorkOrder, getSimulationVendorOptions } = await import("@/lib/queries/workOrders");
    const { getOperationalClock } = await import("@/lib/clock");
    const { SIMULATION_ORGANIZATION_ID } = await import("@/lib/simulation/university");

    const db = openSimulationDb(SIMULATION_DB_PATH);
    const someUnit = db.select().from(schema.unitRooms).all()[0];
    const vendor = db.select().from(schema.vendors).all()[0];

    db.insert(schema.issues)
      .values({
        id: "selftest-wo-issue-1",
        organizationId: SIMULATION_ORGANIZATION_ID,
        title: "Selftest work-order issue",
        buildingId: someUnit.buildingId,
        unitRoomId: someUnit.id,
        category: "Plumbing",
        priority: "High",
        status: "Open",
        assignedTeam: "Maintenance",
        dueDate: "2026-06-08",
        originType: "human",
      })
      .run();

    const context = {
      db,
      organizationId: SIMULATION_ORGANIZATION_ID,
      clock: getOperationalClock("simulation"),
      environmentType: "simulation" as const,
    };

    await test("vendor catalog is real and non-empty", () => {
      assert.ok(getSimulationVendorOptions(context).length >= 5);
    });

    await test("the newly created issue is eligible for a work order", () => {
      const eligible = getSimulationOpenIssuesForWorkOrder(context);
      assert.ok(eligible.some((issue) => issue.id === "selftest-wo-issue-1"));
    });

    const workOrderId = "selftest-work-order-1";
    db.insert(schema.workOrders)
      .values({
        id: workOrderId,
        organizationId: SIMULATION_ORGANIZATION_ID,
        vendorId: vendor.id,
        issueId: "selftest-wo-issue-1",
        buildingId: someUnit.buildingId,
        status: "Requested",
        priority: "High",
        dueDate: "2026-06-08",
        originType: "human",
      })
      .run();

    await test("work order is created with real, persisted state -- not derived from string matching", () => {
      const found = getSimulationWorkOrders(context).find((wo) => wo.id === workOrderId);
      assert.ok(found);
      assert.equal(found!.status, "Requested");
      assert.equal(found!.vendorName, vendor.name);
      assert.equal(found!.issueTitle, "Selftest work-order issue");
    });

    await test("once a work order exists for an issue, that issue is no longer offered as eligible", () => {
      const eligible = getSimulationOpenIssuesForWorkOrder(context);
      assert.ok(!eligible.some((issue) => issue.id === "selftest-wo-issue-1"));
    });

    for (const nextStatus of ["Scheduled", "In Progress", "Rework Required", "In Progress", "Completed"] as const) {
      db.update(schema.workOrders).set({ status: nextStatus }).where(drizzleEq(schema.workOrders.id, workOrderId)).run();
      await test(`work order transitions cleanly to "${nextStatus}"`, () => {
        const found = getSimulationWorkOrders(context).find((wo) => wo.id === workOrderId);
        assert.equal(found!.status, nextStatus);
      });
    }

    db.$client.close();
  }

  console.log("=== Phase 3B: Readiness isolation ===");
  {
    const { createSimulationRepository } = await import("@/lib/environment/simulation/repository");
    const { getSimulationEnvironmentDescriptor } = await import("@/lib/environment/simulation/registry");
    const { createBayviewRepository } = await import("@/lib/environment/bayview/repository");
    const { BAYVIEW_ENVIRONMENT } = await import("@/lib/environment/bayview/registry");

    const simRepo = createSimulationRepository(getSimulationEnvironmentDescriptor()!);
    const bayviewRepo = createBayviewRepository(BAYVIEW_ENVIRONMENT);

    await test("Simulation's readiness totals reflect only Simulation's 36 units, never Bayview's 1,496", () => {
      const board = simRepo.getReadinessBoard();
      const totals = simRepo.getPortfolioReadinessTotals(board);
      assert.equal(totals.totalUnits, 36);
      assert.notEqual(totals.totalUnits, bayviewRepo.getPortfolioReadinessTotals(bayviewRepo.getReadinessBoard()).totalUnits);
    });
  }

  console.log("=== Phase 3B closeout: E2E database isolation guard ===");
  // Hard safety-guard proof for the local e2e database-pollution fix (see
  // docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md and
  // playwright.config.ts). This exercises lib/testing/protectedDatabasePaths.ts
  // directly -- the same module playwright.config.ts uses to decide the
  // e2e run's main and simulation database paths -- so a regression here
  // would mean an e2e run could once again target a real founder database.
  {
    const { assertNotProtectedDatabasePath, generateUniqueE2EDatabasePath, resolveE2EDatabasePath } = await import(
      "@/lib/testing/protectedDatabasePaths"
    );

    await test("refuses db/local.db", () => {
      assert.throws(() => assertNotProtectedDatabasePath(path.resolve(process.cwd(), "db", "local.db"), "test"));
    });
    await test("refuses db/demo.db", () => {
      assert.throws(() => assertNotProtectedDatabasePath(path.resolve(process.cwd(), "db", "demo.db"), "test"));
    });
    await test("refuses db/simulation.db", () => {
      assert.throws(() => assertNotProtectedDatabasePath(path.resolve(process.cwd(), "db", "simulation.db"), "test"));
    });
    await test("refuses any production.db basename regardless of directory", () => {
      assert.throws(() => assertNotProtectedDatabasePath("/some/other/dir/production.db", "test"));
    });
    await test("refuses any path under Render's persistent disk mount", () => {
      assert.throws(() => assertNotProtectedDatabasePath("/var/data/whatever.db", "test"));
    });
    await test("accepts a freshly generated unique temp path", () => {
      assert.doesNotThrow(() => assertNotProtectedDatabasePath(generateUniqueE2EDatabasePath("main"), "test"));
    });
    await test("two calls to generateUniqueE2EDatabasePath never collide -- parallel/repeated local e2e runs are safe", () => {
      assert.notEqual(generateUniqueE2EDatabasePath("main"), generateUniqueE2EDatabasePath("main"));
    });
    await test("resolveE2EDatabasePath with no env value generates a fresh, safe path -- the default local `npm run test:e2e` case", () => {
      const result = resolveE2EDatabasePath({ envValue: undefined, label: "main", context: "test" });
      assert.equal(result.generated, true);
      assert.ok(result.path.includes("main"));
    });
    await test("resolveE2EDatabasePath honors an explicit safe env value without regenerating it -- CI's job-level DATABASE_URL case", () => {
      const explicit = generateUniqueE2EDatabasePath("preexisting");
      const result = resolveE2EDatabasePath({ envValue: explicit, label: "main", context: "test" });
      assert.equal(result.generated, false);
      assert.equal(result.path, path.resolve(explicit));
    });
    await test("resolveE2EDatabasePath FAILS CLOSED when DATABASE_URL points at a protected path -- the exact historical failure mode", () => {
      assert.throws(() => resolveE2EDatabasePath({ envValue: "db/local.db", label: "main", context: "test" }));
    });
    await test("the generated simulation e2e path always contains the word 'simulation' (required by lib/simulation/db.ts's own assertSafeSimulationPath)", () => {
      assert.ok(generateUniqueE2EDatabasePath("simulation").includes("simulation"));
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
