import { resolveDefaultSimulationDbPath } from "@/lib/simulation/db";
import { resetSimulation } from "@/lib/simulation/reset";

// `npm run simulation:reset` -- destroys and regenerates the founder's own
// db/simulation.db (never any other database file; see
// lib/simulation/db.ts's assertSafeSimulationPath). Safe to run at any
// time, including when db/simulation.db does not exist yet.
const counts = resetSimulation();
console.log(`Simulation database reset: ${resolveDefaultSimulationDbPath()}`);
console.log("Simulation State University seeded:", counts);
