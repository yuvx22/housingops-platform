import { destroySimulationDb, openSimulationDb, resolveDefaultSimulationDbPath } from "@/lib/simulation/db";
import { seedSimulationUniversity, type SimulationUniversitySeedCounts } from "@/lib/simulation/university";

// Reset foundation (Phase 3A). Destroys the simulation database file
// entirely and rebuilds it from scratch: fresh migrations, the
// deterministic Simulation State University seed, and the clock reset to
// its baseline instant (2026-06-01, see lib/simulation/university.ts).
//
// Idempotent: calling this twice in a row (or on a simulation database
// that doesn't exist yet) produces the exact same result both times --
// destroySimulationDb() is a no-op if the file is already absent, and
// seedSimulationUniversity() deletes-then-reinserts every row it owns.
//
// Deliberately NOT scenario-aware yet -- there is exactly one baseline
// state (the SSU seed itself), not a chosen scenario's starting state. See
// docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md Section 6/7 for why
// scenario-specific reset behavior is explicitly deferred past this phase.
export function resetSimulation(targetPath: string = resolveDefaultSimulationDbPath()): SimulationUniversitySeedCounts {
  destroySimulationDb(targetPath);
  const db = openSimulationDb(targetPath);
  try {
    return seedSimulationUniversity(db);
  } finally {
    db.$client.close();
  }
}
