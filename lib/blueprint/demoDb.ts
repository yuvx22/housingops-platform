import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import * as schema from "@/db/schema";

// Isolated demo database connection (Sprint 22, Section 0/10). HousingOps'
// `organizationId` columns exist in the schema but are never read/filtered
// by any query in lib/ or app/ (verified during this sprint's preflight
// investigation) -- inserting a second organization's rows into the SAME
// database file that Bayview Housing uses would NOT isolate it at all,
// every existing list/dashboard/dropdown would show both institutions
// mixed together. Real isolation instead comes from a physically SEPARATE
// SQLite file, using the exact same schema/migrations -- zero changes to
// any existing query, zero risk of cross-contamination, trivially
// resettable (delete the file).
//
// This module NEVER reads `process.env.DATABASE_URL` (the real app
// connection, see db/index.ts) and refuses to open a path that resolves to
// it, or to the well-known Bayview/production filenames, as a defense-in-
// depth guard against ever pointing this at real data by mistake.

export const DEFAULT_DEMO_DB_PATH = path.resolve(/* turbopackIgnore: true */ process.cwd(), "db", "demo.db");

// Test-only redirect (Sprint 24 closeout): resolved at CALL TIME, never at
// module load, so a test runner can point every demo-db operation --
// including ones reached indirectly through lib/environment/demoConnection.ts's
// withDemoDb()/demoDatabaseExists(), which previously had no way to target
// anything but the real file -- at an isolated path, without threading a
// parameter through every caller in between. HOUSINGOPS_TEST_DEMO_DB_PATH is
// never set in normal dev/production use; every real caller still gets
// DEFAULT_DEMO_DB_PATH untouched. This is what actually closes the gap that
// let `environment:selftest` silently reset/overwrite a founder's real
// db/demo.db -- see lib/environment/__tests__/run.ts.
export function resolveDefaultDemoDbPath(): string {
  return process.env.HOUSINGOPS_TEST_DEMO_DB_PATH
    ? path.resolve(process.env.HOUSINGOPS_TEST_DEMO_DB_PATH)
    : DEFAULT_DEMO_DB_PATH;
}

const FORBIDDEN_BASENAMES = new Set(["local.db", "production.db"]);

export function assertSafeDemoPath(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  const realDatabaseUrl = process.env.DATABASE_URL ? path.resolve(process.env.DATABASE_URL) : undefined;

  if (realDatabaseUrl && resolved === realDatabaseUrl) {
    throw new Error(`Refusing to use "${resolved}" as a Blueprint demo database -- it is the real app database (DATABASE_URL). Use a separate, clearly-named demo path.`);
  }
  if (FORBIDDEN_BASENAMES.has(path.basename(resolved))) {
    throw new Error(`Refusing to use "${resolved}" as a Blueprint demo database -- its filename matches a real/production database name. Use a separate, clearly-named demo path (e.g. db/demo.db).`);
  }
  if (resolved.startsWith("/var/data")) {
    throw new Error(`Refusing to use "${resolved}" as a Blueprint demo database -- that path is Render's live persistent disk mount. Blueprint demo generation must never target it.`);
  }
}

// drizzle's better-sqlite3 driver actually returns the database augmented
// with `$client` (the raw better-sqlite3 handle) -- typed explicitly here
// so callers can close it (see lib/environment/demoConnection.ts, which
// must never hold a demo connection open across a Reset/Generate cycle).
export type DemoDb = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

// Opens (creating if necessary) an isolated demo database and applies every
// migration in db/migrations -- the SAME migrations the real app database
// uses, so the demo environment is structurally identical, just physically
// separate. Safe to call repeatedly (migrate() is idempotent).
export function openDemoDb(targetPath: string = resolveDefaultDemoDbPath()): DemoDb {
  assertSafeDemoPath(targetPath);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const sqlite = new Database(targetPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.resolve(/* turbopackIgnore: true */ process.cwd(), "db", "migrations") });
  return db;
}

// Deletes the demo database file (and its WAL/SHM sidecars) entirely --
// the "reset" half of "resettable/rebuildable" (Section 10). The next
// openDemoDb() call recreates it from scratch via migrations.
export function resetDemoDb(targetPath: string = resolveDefaultDemoDbPath()): void {
  assertSafeDemoPath(targetPath);
  for (const suffix of ["", "-shm", "-wal"]) {
    const file = `${targetPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}
