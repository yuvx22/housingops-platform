import type { RoleKey } from "@/db/schema";
import { getRolePermissions } from "@/lib/auth/permissions";

// Mirrors lib/blueprint/authorization.ts's canManageDemoEnvironment /
// isDemoGenerationAllowedInThisEnvironment exactly, for the same reasons,
// applied to Simulation instead of the Blueprint onboarding demo.
//
// Phase 3A introduced a process-wide HOUSINGOPS_RUNTIME_MODE env var as the
// simulation on/off switch, on the assumption that a simulation deployment
// would be a fully separate running instance. Phase 3B instead wires
// Simulation into the SAME per-request, cookie-based environment-selection
// mechanism blueprint-demo already uses (lib/environment/resolve.ts) --
// one running process can now serve both Bayview and Simulation requests
// simultaneously, which a process-wide env var cannot correctly represent
// (it would leak "simulation mode" across concurrent requests from
// different sessions). HOUSINGOPS_RUNTIME_MODE / lib/runtime.ts is
// therefore retired; this deployment-level gate (SIMULATION_MODE_ENABLED)
// takes over its actual job -- "is switching into simulation even offered
// at all in this deployment."

export function canManageSimulationEnvironment(roleKey: RoleKey | undefined | null): boolean {
  return getRolePermissions(roleKey)?.canEditInventory ?? false;
}

// Production-safety gate: simulation defaults to disabled whenever
// NODE_ENV is "production" (true on Render) unless
// SIMULATION_MODE_ENABLED=true is explicitly set -- which it is not,
// anywhere, by default. This change does not add or change any Render
// environment variable; a human must opt in later via Render's own
// dashboard for simulation mode to ever be reachable on a live deployment.
type SimulationEnvironmentFlags = { NODE_ENV?: string; SIMULATION_MODE_ENABLED?: string };

export function isSimulationModeAllowedInThisEnvironment(env: SimulationEnvironmentFlags = process.env): boolean {
  if (env.NODE_ENV !== "production") return true;
  return env.SIMULATION_MODE_ENABLED === "true";
}
