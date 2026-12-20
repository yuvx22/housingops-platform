import { eq } from "drizzle-orm";

import { simulationClock } from "@/db/schema";
import type { EnvironmentType } from "@/lib/environment/types";
import { openSimulationDb, type SimulationDb } from "@/lib/simulation/db";

// OperationalClock (Phase 3A, revised in Phase 3B). One authoritative
// interface for "what time is it operationally" -- production/Bayview
// reads the real system clock; simulation reads a persisted,
// founder-controlled instant. Nothing here modifies the OS clock or
// monkey-patches the global `Date` object: this is a plain, explicit
// function every caller opts into, exactly like any other dependency.
//
// Phase 3B change: getOperationalClock() now takes the active
// EnvironmentType explicitly, resolved via the same per-request,
// cookie-based mechanism blueprint-demo already uses
// (lib/environment/resolve.ts), rather than reading a process-wide
// HOUSINGOPS_RUNTIME_MODE env var (Phase 3A's original design). A single
// running process can now serve both Bayview and Simulation requests
// concurrently -- a process-wide env var could not represent that
// correctly (it would leak one request's mode into a different, concurrent
// request). lib/runtime.ts is retired; see
// lib/simulation/authorization.ts's isSimulationModeAllowedInThisEnvironment
// for the deployment-level "is simulation mode allowed at all" gate that
// replaces its production-safety role.
//
// Deliberately minimal migration surface in this phase -- see
// docs/testing/TIME_DEPENDENCY_INVENTORY.md for the full catalog of every
// direct system-time read in the app and why each either was, or was not,
// migrated onto this interface yet.

export interface OperationalClock {
  now(): Date;
  today(): string; // YYYY-MM-DD
}

export interface SimulationClockControls {
  advanceDays(days: number): Date;
  setTime(instant: Date): Date;
  reset(): Date;
}

export const SIMULATION_CLOCK_ROW_ID = "singleton";

export class RealClock implements OperationalClock {
  now(): Date {
    return new Date();
  }

  today(): string {
    return this.now().toISOString().slice(0, 10);
  }
}

// Backed by the isolated simulation database's own `simulation_clock`
// table (one row), never by anything in db/local.db or db/demo.db. Opens
// and closes its own short-lived connection per call rather than holding
// one open across requests -- clock reads/writes are low-frequency, and
// this keeps every call trivially safe to run from a one-off script (the
// reset tool, the selftest suite) without a connection-lifecycle contract.
export class SimulationClock implements OperationalClock, SimulationClockControls {
  constructor(private readonly dbPath?: string) {}

  private withDb<T>(fn: (db: SimulationDb) => T): T {
    // runMigrations=false: the clock is read on nearly every request while
    // Simulation is active (the environment banner, /api/me, every page
    // that calls getOperationalClock("simulation")) -- see
    // openSimulationDb's own comment for why re-running the migrator that
    // often caused a genuine request hang under concurrent load, not just
    // overhead.
    const db = openSimulationDb(this.dbPath, false);
    try {
      return fn(db);
    } finally {
      db.$client.close();
    }
  }

  private readRow(db: SimulationDb) {
    const row = db
      .select()
      .from(simulationClock)
      .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
      .get();
    if (!row) {
      throw new Error(
        "Simulation clock has not been initialized -- seed the simulation " +
          "database (lib/simulation/university.ts sets the baseline instant) " +
          "before reading or advancing the clock.",
      );
    }
    return row;
  }

  now(): Date {
    return this.withDb((db) => new Date(this.readRow(db).currentInstant));
  }

  today(): string {
    return this.now().toISOString().slice(0, 10);
  }

  advanceDays(days: number): Date {
    return this.withDb((db) => {
      const row = this.readRow(db);
      const next = new Date(new Date(row.currentInstant).getTime() + days * 24 * 60 * 60 * 1000);
      db.update(simulationClock)
        .set({ currentInstant: next.toISOString(), updatedAt: new Date().toISOString() })
        .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
        .run();
      return next;
    });
  }

  setTime(instant: Date): Date {
    return this.withDb((db) => {
      this.readRow(db);
      db.update(simulationClock)
        .set({ currentInstant: instant.toISOString(), updatedAt: new Date().toISOString() })
        .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
        .run();
      return instant;
    });
  }

  reset(): Date {
    return this.withDb((db) => {
      const row = this.readRow(db);
      const baseline = new Date(row.baselineInstant);
      db.update(simulationClock)
        .set({ currentInstant: baseline.toISOString(), updatedAt: new Date().toISOString() })
        .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
        .run();
      return baseline;
    });
  }
}

const realClock = new RealClock();

// Resolved fresh on every call (never cached at module scope) so a
// selftest process that sets HOUSINGOPS_TEST_SIMULATION_DB_PATH before
// calling this always gets the correct clock for its current environment.
// `environmentType` is whatever the caller already resolved via
// lib/environment/resolve.ts (or, for the two write-side callers in
// lib/environment/operationalDb.ts, whatever that same resolution
// produced) -- this function does not re-resolve the environment itself,
// so it stays synchronous and side-effect-free.
export function getOperationalClock(environmentType: EnvironmentType): OperationalClock {
  if (environmentType === "simulation") {
    return new SimulationClock();
  }
  return realClock;
}

// Sets (or resets) the simulation clock's row directly against an already-
// open simulation database connection -- used by the university seed and
// the reset tool, which already hold a connection open for the rest of
// their work and shouldn't open a second one just for this.
export function writeSimulationClockBaseline(db: SimulationDb, baselineInstant: Date): void {
  const iso = baselineInstant.toISOString();
  const existing = db
    .select()
    .from(simulationClock)
    .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
    .get();

  if (existing) {
    db.update(simulationClock)
      .set({ currentInstant: iso, baselineInstant: iso, updatedAt: new Date().toISOString() })
      .where(eq(simulationClock.id, SIMULATION_CLOCK_ROW_ID))
      .run();
  } else {
    db.insert(simulationClock)
      .values({ id: SIMULATION_CLOCK_ROW_ID, currentInstant: iso, baselineInstant: iso })
      .run();
  }
}
