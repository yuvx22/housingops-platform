import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { db as bayviewDb } from "@/db";
import * as schema from "@/db/schema";
import { ROOT_ORGANIZATION_ID } from "@/db/schema";
import { getOperationalClock, type OperationalClock } from "@/lib/clock";
import { resolveActiveEnvironment } from "@/lib/environment/resolve";
import type { EnvironmentType } from "@/lib/environment/types";
import { openSimulationDb } from "@/lib/simulation/db";
import { SIMULATION_ORGANIZATION_ID } from "@/lib/simulation/university";

// The write/read-side counterpart to lib/environment/resolve.ts's
// getActiveRepository(): where that resolves the STRUCTURAL/inventory
// abstraction (OperationalRepository), this resolves which literal
// database connection, organization id, and clock a
// checkout/issue/task/vendor/inspection read or write should target for
// the CURRENT request -- based on the exact same per-request, cookie-based
// environment selection (lib/environment/resolve.ts's ENVIRONMENT_COOKIE).
//
// Bayview's connection is the existing long-lived process singleton
// (db/index.ts), used and closed exactly as it always has been (never
// closed here -- it outlives any single request). Simulation's connection
// is opened fresh per call and MUST be closed by the caller when done,
// mirroring lib/environment/demoConnection.ts's withDemoDb() -- which is
// exactly what withOperationalContext below does, so every caller gets
// that lifecycle for free rather than having to remember it.

export type OperationalDb = BetterSQLite3Database<typeof schema>;

export type OperationalContext = {
  db: OperationalDb;
  organizationId: string;
  clock: OperationalClock;
  environmentType: EnvironmentType;
};

// Resolves the active environment and invokes `fn` with the correct
// context, closing any per-call connection it opened afterward -- even if
// `fn` throws. Returns `{ error }` (never a fallback to a different
// database) when the active environment is the Blueprint onboarding demo,
// which does not support these modules (DEMO_CAPABILITIES) -- this is a
// defense-in-depth check; every caller's page should already have refused
// to render via `repository.descriptor.capabilities` before reaching here.
export async function withOperationalContext<T>(
  fn: (context: OperationalContext) => T,
): Promise<T | { error: string }> {
  const descriptor = await resolveActiveEnvironment();

  if (descriptor.type === "blueprint-demo") {
    return { error: "This module is not available in a Blueprint demo environment." };
  }

  if (descriptor.type === "simulation") {
    // runMigrations=false: this is the per-request hot path -- see
    // openSimulationDb's own comment for why re-running the migrator on
    // every request caused a genuine hang under real concurrent request
    // load (found via e2e/simulation-mode.spec.ts), not just overhead.
    const simulationDb = openSimulationDb(undefined, false);
    try {
      return fn({
        db: simulationDb,
        organizationId: SIMULATION_ORGANIZATION_ID,
        clock: getOperationalClock("simulation"),
        environmentType: "simulation",
      });
    } finally {
      simulationDb.$client.close();
    }
  }

  return fn({
    db: bayviewDb,
    organizationId: ROOT_ORGANIZATION_ID,
    clock: getOperationalClock("legacy"),
    environmentType: "legacy",
  });
}
