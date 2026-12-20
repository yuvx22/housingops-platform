import { organizations } from "@/db/schema";
import { SIMULATION_CAPABILITIES } from "@/lib/environment/capabilities";
import { withSimulationDb } from "@/lib/environment/simulationConnection";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

export const SIMULATION_ENVIRONMENT_ID = "simulation";

// Unlike the Blueprint demo (whose identity comes from whatever was last
// compiled), the Simulation State University's identity is fixed -- it is
// one specific, deterministic institution (lib/simulation/university.ts),
// not an arbitrary compiled organization. Still returns null (never
// fabricates) when no simulation database exists yet or nothing has been
// seeded into it, matching the demo registry's "never a fallback" rule.
export function getSimulationEnvironmentDescriptor(): EnvironmentDescriptor | null {
  return withSimulationDb((db) => {
    const org = db.select().from(organizations).all()[0];
    if (!org) return null;

    return {
      id: SIMULATION_ENVIRONMENT_ID,
      type: "simulation",
      displayName: org.name,
      organizationKey: org.code,
      readOnly: false,
      capabilities: SIMULATION_CAPABILITIES,
    } satisfies EnvironmentDescriptor;
  });
}
