import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";

// Historical incident (Phase 3B closeout, 2026-09-07): `npm run test:e2e`
// run locally with no `DATABASE_URL` set fell back to db/index.ts's own
// default (`./db/local.db`), so ordinary local e2e runs silently wrote real
// checkout/issue rows into the founder's actual database -- see
// docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md for the forensic record.
//
// This module is the single, shared source of truth for "is this path safe
// to point an automated test run at." Both the e2e suite's main application
// database and its simulation database route through it (playwright.config.ts),
// so the same mistake can never happen in one without the other. It is
// deliberately independent of lib/blueprint/demoDb.ts's assertSafeDemoPath
// and lib/simulation/db.ts's assertSafeSimulationPath -- those guard what
// those specific subsystems are allowed to open in normal operation; this
// guards what an automated *test run* is allowed to target, which is a
// stricter, narrower question asked at a different point in the stack.
const PROTECTED_BASENAMES = new Set(["local.db", "demo.db", "simulation.db", "production.db"]);
const PROTECTED_PATH_PREFIXES = ["/var/data"];

export function assertNotProtectedDatabasePath(targetPath: string, context: string): void {
  const resolved = path.resolve(targetPath);
  const basename = path.basename(resolved);

  if (PROTECTED_BASENAMES.has(basename)) {
    throw new Error(
      `Refusing to use "${resolved}" as ${context} -- its filename matches a known founder/production database (${[...PROTECTED_BASENAMES].join(", ")}). Automated test runs must always use a freshly generated, isolated database path.`,
    );
  }

  for (const prefix of PROTECTED_PATH_PREFIXES) {
    if (resolved.startsWith(prefix)) {
      throw new Error(
        `Refusing to use "${resolved}" as ${context} -- that path is under a real persistent-disk mount (${prefix}) and must never be an automated test target.`,
      );
    }
  }
}

// Generates a path guaranteed unique per call (pid + timestamp + random
// suffix) so concurrent or repeated local `npm run test:e2e` invocations
// never collide on the same file. `label` is embedded in the filename both
// for human debuggability and because, for the simulation database
// specifically, lib/simulation/db.ts's own assertSafeSimulationPath
// separately requires every simulation database path to literally contain
// the word "simulation" -- passing label: "simulation" satisfies that
// independently-enforced guard too, without this module needing to know it
// exists.
export function generateUniqueE2EDatabasePath(label: string): string {
  const unique = `housingops-e2e-${label}-${process.pid}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.db`;
  return path.join(os.tmpdir(), unique);
}

export type E2EDatabasePathResolution = { path: string; generated: boolean };

// The actual bootstrap decision, shared by playwright.config.ts (the real
// caller) and lib/simulation/__tests__/run.ts (which exercises it directly
// as the hard safety-guard proof required by this closeout fix, including
// the exact case that caused the historical pollution).
//
// - If `envValue` is already set (e.g. CI's job-level `DATABASE_URL`, or a
//   developer's own explicit override), it is honored as-is -- CI already
//   migrates/seeds that exact path itself as its own explicit prior step,
//   and changing that would make CI failures harder to reproduce.
//   `generated: false` tells the caller this bootstrap did not create the
//   file, so it is not this run's to delete afterward.
// - Otherwise, a brand-new unique path is generated. This is the default,
//   no-configuration-required local case -- the one the historical
//   pollution incident fell through.
//
// Either way, the resolved path is validated against
// assertNotProtectedDatabasePath before being returned, so even an
// explicit-but-wrong override fails closed instead of silently running.
export function resolveE2EDatabasePath(options: {
  envValue: string | undefined;
  label: string;
  context: string;
}): E2EDatabasePathResolution {
  const resolution: E2EDatabasePathResolution = options.envValue
    ? { path: path.resolve(options.envValue), generated: false }
    : { path: generateUniqueE2EDatabasePath(options.label), generated: true };

  assertNotProtectedDatabasePath(resolution.path, options.context);
  return resolution;
}
