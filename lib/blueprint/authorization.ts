import type { RoleKey } from "@/db/schema";
import { getRolePermissions } from "@/lib/auth/permissions";

// Temporary Admin-only boundary for Blueprint demo-environment mutations
// (Sprint 22 security closeout). Generate/Reset create and destroy rows --
// even though only in the isolated demo database -- so
// canAccessAdministration (which also admits Supervisor) is too permissive
// for them. Reuses canEditInventory, the platform's existing, stricter,
// Admin-only permission for structural-data mutation (see
// lib/auth/permissions.ts), rather than inventing a new permission flag.
// Analysis/preview (which never write) are unaffected and stay on
// canAccessAdministration. A future HousingOps Platform Developer /
// Implementation Specialist role will replace this temporary boundary.
//
// Pulled out of lib/actions/blueprint.ts into its own plain module (rather
// than defined inline there) because a "use server" file may only export
// async Server Actions -- this predicate needs to be a plain, directly
// importable function so it can be unit-tested without a real session/cookie.
export function canManageDemoEnvironment(roleKey: RoleKey | undefined | null): boolean {
  return getRolePermissions(roleKey)?.canEditInventory ?? false;
}

// Production-safety gate: demo generation/reset defaults to disabled
// whenever NODE_ENV is "production" (true on Render, see render.yaml)
// unless BLUEPRINT_DEMO_ENABLED=true is explicitly set -- which it is not,
// anywhere, as of this closeout, and this change does not add or change any
// Render environment variable. The gate simply defaults closed in
// production until a human opts it in later via Render's own dashboard.
// Analysis/preview stay available in every environment since they never
// write to any database.
type DemoEnvironmentFlags = { NODE_ENV?: string; BLUEPRINT_DEMO_ENABLED?: string };

export function isDemoGenerationAllowedInThisEnvironment(env: DemoEnvironmentFlags = process.env): boolean {
  if (env.NODE_ENV !== "production") return true;
  return env.BLUEPRINT_DEMO_ENABLED === "true";
}
