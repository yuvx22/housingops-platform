import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import * as schema from "@/db/schema";

// Isolated simulation database connection (Phase 3A -- Operational
// Simulation Foundation). Modeled directly on lib/blueprint/demoDb.ts's
// proven openDemoDb()/assertSafeDemoPath() pattern: a physically separate
// SQLite file, built from the exact same migrations as every other
// HousingOps database, so it is structurally identical but can never share
// rows with Bayview's real db/local.db or the Blueprint onboarding demo's
// db/demo.db.
//
// This module NEVER reads `process.env.DATABASE_URL` (db/index.ts's real
// app connection) and refuses to open a path that resolves to it, or to
// any well-known Bayview/production/demo filename, or to Render's live
// persistent disk -- the guard below is deliberately at least as strict as
// assertSafeDemoPath, and additionally forbids the demo database
// specifically (assertSafeDemoPath has no reason to know about
// simulation.db, but assertSafeSimulationPath must know about demo.db,
// since both are "not real, isolated, resettable" databases that must
// still never be confused with each other).

export const DEFAULT_SIMULATION_DB_PATH = path.resolve(
  /* turbopackIgnore: true */ process.cwd(),
  "db",
  "simulation.db",
);

// Test-only redirect, resolved at CALL TIME (never at module load) so a
// test runner can point every simulation-db operation at an isolated path
// without threading a parameter through every caller -- exactly the same
// mechanism, and the same reason, as HOUSINGOPS_TEST_DEMO_DB_PATH
// (lib/blueprint/demoDb.ts). Never set in normal dev/production use.
export function resolveDefaultSimulationDbPath(): string {
  return process.env.HOUSINGOPS_TEST_SIMULATION_DB_PATH
    ? path.resolve(process.env.HOUSINGOPS_TEST_SIMULATION_DB_PATH)
    : DEFAULT_SIMULATION_DB_PATH;
}

const FORBIDDEN_BASENAMES = new Set([
  "local.db",
  "production.db",
  "demo.db",
]);

export function assertSafeSimulationPath(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  const realDatabaseUrl = process.env.DATABASE_URL ? path.resolve(process.env.DATABASE_URL) : undefined;

  if (realDatabaseUrl && resolved === realDatabaseUrl) {
    throw new Error(`Refusing to use "${resolved}" as a simulation database -- it is the real app database (DATABASE_URL). Use a separate, clearly-named simulation path.`);
  }
  if (FORBIDDEN_BASENAMES.has(path.basename(resolved))) {
    throw new Error(`Refusing to use "${resolved}" as a simulation database -- its filename matches a real/production/demo database name. Use a separate, clearly-named simulation path (e.g. db/simulation.db).`);
  }
  if (resolved.startsWith("/var/data")) {
    throw new Error(`Refusing to use "${resolved}" as a simulation database -- that path is Render's live persistent disk mount. Simulation tooling must never target it.`);
  }
  if (!resolved.includes("simulation")) {
    throw new Error(`Refusing to use "${resolved}" as a simulation database -- its path does not contain "simulation". This guard exists so a typo can never silently repurpose an unrelated file; simulation database paths must say what they are.`);
  }
}

// drizzle's better-sqlite3 driver actually returns the database augmented
// with `$client` (the raw better-sqlite3 handle) -- typed explicitly here
// so callers can close it, mirroring lib/blueprint/demoDb.ts's DemoDb type.
export type SimulationDb = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

// Opens (creating if necessary) an isolated simulation database and applies
// every migration in db/migrations -- the SAME migrations every other
// HousingOps database uses, so the simulation is structurally identical,
// just physically separate. Safe to call repeatedly (migrate() is
// idempotent).
//
// `runMigrations` defaults to true for setup/reset/test call sites (this
// is the "make sure the schema is current" entry point). Phase 3B's
// per-request hot path (lib/environment/operationalDb.ts's
// withOperationalContext, called on every single page render/action while
// Simulation is active) passes `false`: running drizzle's migrator opens
// its own write transaction against the `__drizzle_migrations` bookkeeping
// table on every call, and concurrent Next.js requests (a page's own data
// fetch, EnvironmentBanner, AccountPanel's /api/me, prefetching, all
// potentially touching the simulation db within the same moment) each
// trying to do that at once caused a genuine, reproducible request hang
// under real browser load (found via e2e/simulation-mode.spec.ts) --
// something a single-script self-test run never exercises. The schema
// only ever changes when a new migration ships; re-running the migrator
// on every request was never actually necessary for correctness, only a
// convenience that turned out not to be free.
export function openSimulationDb(
  targetPath: string = resolveDefaultSimulationDbPath(),
  runMigrations: boolean = true,
): SimulationDb {
  assertSafeSimulationPath(targetPath);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const sqlite = new Database(targetPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  if (runMigrations) {
    migrate(db, { migrationsFolder: path.resolve(/* turbopackIgnore: true */ process.cwd(), "db", "migrations") });
  }
  return db;
}

// Deletes the simulation database file (and its WAL/SHM sidecars) entirely
// -- the destructive half of "the founder must be able to destroy and
// regenerate the simulation state safely." The next openSimulationDb()
// call recreates it from scratch via migrations.
export function destroySimulationDb(targetPath: string = resolveDefaultSimulationDbPath()): void {
  assertSafeSimulationPath(targetPath);
  for (const suffix of ["", "-shm", "-wal"]) {
    const file = `${targetPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}
