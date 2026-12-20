import fs from "node:fs";

import { openSimulationDb, resolveDefaultSimulationDbPath, type SimulationDb } from "@/lib/simulation/db";

// Mirrors lib/environment/demoConnection.ts exactly, for the same reasons:
// simulation database connections must never be cached across requests (a
// long-lived handle would keep reading/writing an orphaned file descriptor
// across a Reset), so every call here opens a fresh connection and the
// caller closes it when done.

export function simulationDatabaseExists(): boolean {
  return fs.existsSync(resolveDefaultSimulationDbPath());
}

// Opens a fresh simulation connection and guarantees it's closed
// afterward, even if `fn` throws. Returns null (never a fallback to any
// other database) when no simulation database exists yet -- "no
// simulation environment available, run `npm run simulation:reset`
// locally first."
export function withSimulationDb<T>(fn: (db: SimulationDb) => T): T | null {
  if (!simulationDatabaseExists()) return null;

  // runMigrations=false: this is the per-request hot path (every read-side
  // repository call while Simulation is active), not a setup/reset call --
  // see openSimulationDb's own comment for why re-migrating on every call
  // is unsafe under real concurrent request load, not just wasteful.
  const db = openSimulationDb(undefined, false);
  try {
    return fn(db);
  } finally {
    db.$client.close();
  }
}
