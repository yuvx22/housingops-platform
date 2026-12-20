import { isDemoGenerationAllowedInThisEnvironment } from "@/lib/blueprint/authorization";
import { getDemoEnvironmentDescriptor } from "@/lib/environment/demo/registry";
import { BAYVIEW_ENVIRONMENT } from "@/lib/environment/bayview/registry";
import { getSimulationEnvironmentDescriptor } from "@/lib/environment/simulation/registry";
import type { EnvironmentDescriptor } from "@/lib/environment/types";
import { isSimulationModeAllowedInThisEnvironment } from "@/lib/simulation/authorization";

// The single place that decides which environments exist for this request.
// Bayview is always available. The Blueprint demo environment is
// available only when BOTH:
//   1. a compiled demo database actually exists (never fabricated, never a
//      fallback to any other database -- Section 5), and
//   2. demo capability is allowed in this deployment environment.
//
// (2) deliberately reuses Sprint 22's isDemoGenerationAllowedInThisEnvironment
// flag (BLUEPRINT_DEMO_ENABLED, gated on NODE_ENV=production) rather than
// introducing a second flag -- Section 5 asks for an explicit decision here,
// and this sprint's decision is that ONE flag governs both "may this
// process generate a demo environment" and "may this process expose demo
// browsing," since both describe the same underlying question ("is
// Blueprint demo capability turned on here"). No Render environment
// variable is added or changed by this decision.
export function listAvailableEnvironments(): EnvironmentDescriptor[] {
  const environments: EnvironmentDescriptor[] = [BAYVIEW_ENVIRONMENT];

  if (isDemoGenerationAllowedInThisEnvironment()) {
    const demo = getDemoEnvironmentDescriptor();
    if (demo) environments.push(demo);
  }

  if (isSimulationModeAllowedInThisEnvironment()) {
    const simulation = getSimulationEnvironmentDescriptor();
    if (simulation) environments.push(simulation);
  }

  return environments;
}
