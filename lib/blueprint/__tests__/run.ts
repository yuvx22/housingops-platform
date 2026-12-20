import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Self-tests for the Sprint 22 Blueprint Lite pipeline -- ingestion,
// validation, normalization/ambiguity, dry-run generation planning, and
// compilation into an isolated demo database. Runs via
// `npm run blueprint:selftest` (tsx, no test framework dependency, matching
// lib/inspection/__tests__/run.ts and evals/ai/__tests__/run.ts).

const DEMO_DB_PATH = path.resolve(process.cwd(), "db", "demo-selftest.db");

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

  const { generateFilledBlueprintWorkbook } = await import("@/lib/blueprint/templateGenerator");
  const { parseBlueprintWorkbook } = await import("@/lib/blueprint/parser");
  const { buildBlueprint } = await import("@/lib/blueprint/build");
  const { hasBlockingErrors, summarizeFindings } = await import("@/lib/blueprint/findings");
  const { buildGenerationPlan } = await import("@/lib/blueprint/generationPlan");
  const { compileBlueprint } = await import("@/lib/blueprint/compiler");
  const { openDemoDb, resetDemoDb, assertSafeDemoPath } = await import("@/lib/blueprint/demoDb");
  const { ABC_UNIVERSITY_ROWS } = await import("@/lib/blueprint/fixtures/abcUniversity");
  const { BROKEN_EXAMPLE_ROWS } = await import("@/lib/blueprint/fixtures/brokenExample");
  const schema = await import("@/db/schema");

  async function rowsToBuffer(rows: Record<string, Record<string, string | number>[]>): Promise<Buffer> {
    const workbook = await generateFilledBlueprintWorkbook(rows);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  console.log("=== Valid workbook (ABC University fixture) ===");
  let abcBlueprint: Awaited<ReturnType<typeof buildBlueprint>>["blueprint"];
  {
    const buffer = await rowsToBuffer(ABC_UNIVERSITY_ROWS);
    const parsed = await parseBlueprintWorkbook(buffer, "ABC_University_Blueprint.xlsx");
    const { blueprint, findings } = buildBlueprint(parsed);
    abcBlueprint = blueprint;

    await test("a valid workbook produces zero findings of any severity", () => {
      const summary = summarizeFindings(findings);
      assert.deepEqual(summary, { ERROR: 0, WARNING: 0, AMBIGUITY: 0, INFO: 0 });
    });

    await test("differing floor plans keep their own distinct space sets (no cross-contamination)", () => {
      const studioSpaces = blueprint.spaces.filter((s) => s.floorPlanKey === "studio").map((s) => s.key);
      const suiteSpaces = blueprint.spaces.filter((s) => s.floorPlanKey === "2x2-suite").map((s) => s.key);
      assert.ok(!studioSpaces.includes("kitchen"), "studio should not inherit the suite's Kitchen space");
      assert.ok(!studioSpaces.includes("patio"), "studio should not inherit the suite's Patio space");
      assert.ok(suiteSpaces.includes("patio"), "the 2x2-suite floor plan should keep its optional Patio space");
    });

    await test("optional space (Patio) only appears on the floor plan that declares it", () => {
      const floorPlansWithPatio = new Set(blueprint.spaces.filter((s) => s.key === "patio").map((s) => s.floorPlanKey));
      assert.deepEqual([...floorPlansWithPatio], ["2x2-suite"]);
    });

    await test("terminology rename is captured without mutating underlying stable keys", () => {
      const bedroomMapping = blueprint.terminology.find((t) => t.standardTerm === "bedroom");
      assert.equal(bedroomMapping?.displayLabel, "Bed Space");
      // The space's own stable key is untouched by the terminology rename.
      const bedroomA = blueprint.spaces.find((s) => s.floorPlanKey === "2x2-suite" && s.key === "bedroom-a");
      assert.equal(bedroomA?.key, "bedroom-a");
      assert.equal(bedroomA?.displayLabel, "Bedroom A");
    });

    await test("alias is preserved on the space entity ('Bedroom A' / 'Bed Space A')", () => {
      const bedroomA = blueprint.spaces.find((s) => s.floorPlanKey === "2x2-suite" && s.key === "bedroom-a");
      assert.deepEqual(bedroomA?.aliases, ["Bed Space A"]);
    });

    await test("'Bedroom A' vs 'Bedroom B' is NOT flagged as an ambiguous near-duplicate", () => {
      assert.equal(findings.some((f) => f.code === "SIMILAR_LABELS"), false);
    });
  }

  console.log("=== Validation engine: individual defects ===");
  {
    async function findingsFor(rows: Record<string, Record<string, string | number>[]>) {
      const buffer = await rowsToBuffer(rows);
      const parsed = await parseBlueprintWorkbook(buffer, "test.xlsx");
      return buildBlueprint(parsed).findings;
    }

    await test("building referencing a nonexistent property_key is an ORPHAN_REFERENCE ERROR", async () => {
      const rows = structuredClone(ABC_UNIVERSITY_ROWS);
      rows.Buildings[0].property_key = "does-not-exist";
      const findings = await findingsFor(rows);
      assert.ok(findings.some((f) => f.code === "ORPHAN_REFERENCE" && f.severity === "ERROR"));
    });

    await test("duplicate building_key is a DUPLICATE_KEY ERROR", async () => {
      const rows = structuredClone(ABC_UNIVERSITY_ROWS);
      rows.Buildings[1].building_key = rows.Buildings[0].building_key;
      const findings = await findingsFor(rows);
      assert.ok(findings.some((f) => f.code === "DUPLICATE_KEY" && f.severity === "ERROR"));
    });

    await test("unit referencing a nonexistent floor_plan_key is an ORPHAN_REFERENCE ERROR", async () => {
      const rows = structuredClone(ABC_UNIVERSITY_ROWS);
      rows.Units[0].floor_plan_key = "does-not-exist";
      const findings = await findingsFor(rows);
      assert.ok(findings.some((f) => f.code === "ORPHAN_REFERENCE" && f.severity === "ERROR"));
    });

    await test("unit referencing a nonexistent building_key is an ORPHAN_REFERENCE ERROR", async () => {
      const rows = structuredClone(ABC_UNIVERSITY_ROWS);
      rows.Units[0].building_key = "does-not-exist";
      const findings = await findingsFor(rows);
      assert.ok(findings.some((f) => f.code === "ORPHAN_REFERENCE" && f.severity === "ERROR"));
    });

    await test("missing a required field (blank display_name) is a MISSING_REQUIRED_FIELD ERROR", async () => {
      const rows = structuredClone(ABC_UNIVERSITY_ROWS);
      rows.Buildings[0].display_name = "";
      const findings = await findingsFor(rows);
      assert.ok(findings.some((f) => f.code === "MISSING_REQUIRED_FIELD" && f.severity === "ERROR"));
    });

    await test("a workbook genuinely missing a required sheet tab is a MISSING_SHEET ERROR", async () => {
      // generateFilledBlueprintWorkbook() always creates all 9 sheet tabs
      // (empty ones included), so simulating a truly missing SHEET (not just
      // missing rows) requires building the workbook by hand with the Units
      // tab omitted entirely.
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      const orgSheet = workbook.addWorksheet("Organization");
      orgSheet.addRow(["org_key", "name", "short_name", "timezone", "brand_primary_color", "brand_logo_url"]);
      orgSheet.addRow(["abc-university", "ABC University", "ABC", "America/Chicago", "", ""]);
      for (const sheetName of ["Properties", "Buildings", "Floor_Plans", "Spaces", "Inspection_Items", "Terminology", "Roles"]) {
        workbook.addWorksheet(sheetName);
      }
      // Units is intentionally never added.
      const arrayBuffer = await workbook.xlsx.writeBuffer();
      const parsed = await parseBlueprintWorkbook(Buffer.from(arrayBuffer), "test.xlsx");
      assert.ok(parsed.missingSheetNames.includes("Units"));
      const findings = buildBlueprint(parsed).findings;
      assert.ok(findings.some((f) => f.code === "MISSING_SHEET" && f.severity === "ERROR"));
    });
  }

  console.log("=== No writes during parsing/validation ===");
  {
    await test("parseBlueprintWorkbook + buildBlueprint never touch any database file", async () => {
      resetDemoDb(DEMO_DB_PATH);
      const before = fs.existsSync(DEMO_DB_PATH);
      const buffer = await rowsToBuffer(ABC_UNIVERSITY_ROWS);
      await parseBlueprintWorkbook(buffer, "test.xlsx");
      const parsed = await parseBlueprintWorkbook(buffer, "test.xlsx");
      buildBlueprint(parsed);
      const after = fs.existsSync(DEMO_DB_PATH);
      assert.equal(before, false);
      assert.equal(after, false, "parsing/validation must not create a demo database file as a side effect");
    });
  }

  console.log("=== Demo database isolation guard ===");
  {
    await test("assertSafeDemoPath refuses the real DATABASE_URL", () => {
      const previous = process.env.DATABASE_URL;
      process.env.DATABASE_URL = "db/local.db";
      try {
        assert.throws(() => assertSafeDemoPath("db/local.db"));
      } finally {
        if (previous === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = previous;
      }
    });

    await test("assertSafeDemoPath refuses Render's live persistent-disk path", () => {
      assert.throws(() => assertSafeDemoPath("/var/data/local.db"));
    });

    await test("assertSafeDemoPath refuses a bare 'local.db' filename regardless of directory", () => {
      assert.throws(() => assertSafeDemoPath("/some/other/dir/local.db"));
    });

    await test("assertSafeDemoPath accepts a clearly-named demo path", () => {
      assert.doesNotThrow(() => assertSafeDemoPath(DEMO_DB_PATH));
    });
  }

  console.log("=== Authorization: demo generation/reset is Admin-only (closeout) ===");
  {
    const { canManageDemoEnvironment, isDemoGenerationAllowedInThisEnvironment } = await import("@/lib/blueprint/authorization");

    await test("Admin can manage the demo environment", () => {
      assert.equal(canManageDemoEnvironment("admin"), true);
    });
    await test("Supervisor cannot manage the demo environment (canAccessAdministration alone is too permissive)", () => {
      assert.equal(canManageDemoEnvironment("supervisor"), false);
    });
    await test("RA cannot manage the demo environment", () => {
      assert.equal(canManageDemoEnvironment("ra"), false);
    });
    await test("Operations cannot manage the demo environment", () => {
      assert.equal(canManageDemoEnvironment("operations"), false);
    });
    await test("Vendor Coordinator cannot manage the demo environment", () => {
      assert.equal(canManageDemoEnvironment("vendor_coordinator"), false);
    });
    await test("no role (signed out / unrecognized) cannot manage the demo environment", () => {
      assert.equal(canManageDemoEnvironment(undefined), false);
      assert.equal(canManageDemoEnvironment(null), false);
    });

    console.log("=== Production-safety gate: demo generation defaults closed in production ===");

    await test("outside production (e.g. local dev/test), demo generation is allowed regardless of the flag", () => {
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "development" }), true);
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "test" }), true);
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: undefined }), true);
    });
    await test("in production, demo generation is disabled by default (no opt-in flag set)", () => {
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "production" }), false);
    });
    await test("in production, demo generation stays disabled unless BLUEPRINT_DEMO_ENABLED is exactly 'true'", () => {
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "production", BLUEPRINT_DEMO_ENABLED: "1" }), false);
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "production", BLUEPRINT_DEMO_ENABLED: "TRUE" }), false);
    });
    await test("in production, an explicit BLUEPRINT_DEMO_ENABLED=true opts back in", () => {
      assert.equal(isDemoGenerationAllowedInThisEnvironment({ NODE_ENV: "production", BLUEPRINT_DEMO_ENABLED: "true" }), true);
    });
    await test("this repo's actual current environment does not have BLUEPRINT_DEMO_ENABLED set (no Render change made)", () => {
      assert.equal(process.env.BLUEPRINT_DEMO_ENABLED, undefined);
    });
  }

  console.log("=== Dry run + compilation: counts, determinism, repeatability ===");
  {
    await test("dry-run generation plan matches actual compiled row counts exactly", () => {
      resetDemoDb(DEMO_DB_PATH);
      const db = openDemoDb(DEMO_DB_PATH);
      const plan = buildGenerationPlan(abcBlueprint);
      compileBlueprint(abcBlueprint, [], db);

      assert.equal(db.select().from(schema.buildings).all().length, plan.buildingCount);
      assert.equal(db.select().from(schema.unitRooms).all().length, plan.unitCount);
      assert.equal(db.select().from(schema.spaces).all().length, plan.spaceCount);
      assert.equal(db.select().from(schema.floorPlans).all().length, plan.floorPlanCount);
      assert.equal(db.select().from(schema.inspectionConfigItems).all().length, plan.inspectionConfigItemCount);
      assert.equal(db.select().from(schema.terminologyMappings).all().length, plan.terminologyMappingCount);
    });

    await test("re-compiling the SAME Blueprint into the SAME demo db is deterministic and idempotent", () => {
      const db = openDemoDb(DEMO_DB_PATH);
      const before = {
        buildings: db.select().from(schema.buildings).all().length,
        units: db.select().from(schema.unitRooms).all().length,
        spaces: db.select().from(schema.spaces).all().length,
      };
      const firstOrgId = compileBlueprint(abcBlueprint, [], db).organizationId;
      const secondOrgId = compileBlueprint(abcBlueprint, [], db).organizationId;
      const after = {
        buildings: db.select().from(schema.buildings).all().length,
        units: db.select().from(schema.unitRooms).all().length,
        spaces: db.select().from(schema.spaces).all().length,
      };
      assert.equal(firstOrgId, secondOrgId);
      assert.deepEqual(before, after);
    });

    await test("resetDemoDb() + re-open + re-compile reproduces an identical structural result", () => {
      const before = {
        buildings: openDemoDb(DEMO_DB_PATH).select().from(schema.buildings).all().length,
      };
      resetDemoDb(DEMO_DB_PATH);
      assert.equal(fs.existsSync(DEMO_DB_PATH), false);
      const db = openDemoDb(DEMO_DB_PATH);
      compileBlueprint(abcBlueprint, [], db);
      const after = {
        buildings: db.select().from(schema.buildings).all().length,
      };
      assert.deepEqual(before, after);
    });

    resetDemoDb(DEMO_DB_PATH);
  }

  console.log("=== Intentionally broken workbook: HousingOps refuses to generate it ===");
  {
    const buffer = await rowsToBuffer(BROKEN_EXAMPLE_ROWS);
    const parsed = await parseBlueprintWorkbook(buffer, "Broken_Example_Blueprint.xlsx");
    const { blueprint, findings } = buildBlueprint(parsed);

    await test("the broken fixture produces at least one ERROR finding", () => {
      assert.ok(hasBlockingErrors(findings));
    });

    await test("the broken fixture is caught for each distinct defect (duplicate key, orphan refs, missing field)", () => {
      const codes = new Set(findings.map((f) => f.code));
      assert.ok(codes.has("DUPLICATE_KEY"));
      assert.ok(codes.has("ORPHAN_REFERENCE"));
      assert.ok(codes.has("MISSING_REQUIRED_FIELD"));
    });

    await test("compileBlueprint() throws rather than generating anything for a Blueprint with unresolved errors", () => {
      resetDemoDb(DEMO_DB_PATH);
      const db = openDemoDb(DEMO_DB_PATH);
      assert.throws(() => compileBlueprint(blueprint, findings, db), /Refusing to compile/);
      assert.equal(db.select().from(schema.organizations).all().length, 0, "no rows should have been written");
    });

    resetDemoDb(DEMO_DB_PATH);
  }

  console.log("=== Malformed spreadsheets ===");
  {
    await test("a buffer that isn't a real xlsx file throws a catchable error rather than corrupting state", async () => {
      const notAWorkbook = Buffer.from("this is not a zip/xlsx file at all");
      await assert.rejects(() => parseBlueprintWorkbook(notAWorkbook, "not-a-workbook.xlsx"));
    });
  }

  resetDemoDb(DEMO_DB_PATH);
  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
