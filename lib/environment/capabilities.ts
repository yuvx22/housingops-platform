import type { EnvironmentCapabilities } from "./types";

// Bayview is the full, existing application -- every module is available,
// unchanged (Sprint 23, Section 2A: "preserve current application behavior").
export const BAYVIEW_CAPABILITIES: EnvironmentCapabilities = {
  inventory: true,
  inspections: true,
  readiness: true,
  issues: true,
  tasks: true,
  vendors: true,
  checkout: true,
  assistantFullDomain: true,
};

// A Blueprint demo environment only has structural inventory (Sprint 22's
// compiler output) and whatever inspections a founder actually runs against
// it during this sprint's wiring. Issues/Tasks/Vendors/Checkout have no
// demo-scoped records at all (Section 13) -- rather than half-wire them
// against Bayview's real, unscoped tables (a data-isolation risk), they
// are explicitly unsupported and say so honestly instead of leaking
// Bayview data or crashing.
export const DEMO_CAPABILITIES: EnvironmentCapabilities = {
  inventory: true,
  inspections: true,
  readiness: true,
  issues: false,
  tasks: false,
  vendors: false,
  checkout: false,
  assistantFullDomain: false,
};

// Phase 3B: unlike the Blueprint onboarding demo, the Simulation State
// University exists specifically to exercise the FULL operational
// lifecycle (checkout -> inspection -> issue -> work order -> readiness),
// so every module is genuinely supported -- backed by real, simulation-
// scoped write paths (lib/environment/operationalDb.ts), not a half-wired
// read-only view. assistantFullDomain stays false for now: the knowledge
// layer's grounded-answer tools are not yet simulation-aware (out of
// Phase 3B's scope; see docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md).
export const SIMULATION_CAPABILITIES: EnvironmentCapabilities = {
  inventory: true,
  inspections: true,
  readiness: true,
  issues: true,
  tasks: true,
  vendors: true,
  checkout: true,
  assistantFullDomain: false,
};
