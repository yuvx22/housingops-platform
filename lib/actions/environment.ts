"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { ENVIRONMENT_COOKIE } from "@/lib/environment/resolve";
import { listAvailableEnvironments } from "@/lib/environment/registry";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

// This is a "use server" export, reachable directly by any authenticated
// client regardless of page-level gating -- must not rely on that alone
// (same reasoning as requireAdministrationViewer in lib/actions/inventory-admin.ts
// and lib/actions/blueprint.ts). Environment switching is a read/browse
// capability (Section 18: "possibly Supervisor read/test access if
// justified") -- it never mutates either environment's data, so it uses the
// same Administration-viewer policy (Supervisor + Admin) as Blueprint
// preview, not the stricter Admin-only bar Sprint 22 set for actually
// generating/resetting a demo database.
async function requireEnvironmentViewer() {
  const user = await getCurrentUser();
  if (!user) return { ok: false } as const;
  if (!getRolePermissions(user.roleKey)?.canAccessAdministration) return { ok: false } as const;
  return { ok: true, user } as const;
}

export type ListEnvironmentsResult =
  | { ok: true; environments: EnvironmentDescriptor[] }
  | { ok: false; error: string };

export async function listEnvironmentsForSwitcher(): Promise<ListEnvironmentsResult> {
  const auth = await requireEnvironmentViewer();
  if (!auth.ok) return { ok: false, error: "Not authorized." };
  return { ok: true, environments: listAvailableEnvironments() };
}

export type SetActiveEnvironmentResult = { ok: true } | { ok: false; error: string };

// Switching never mutates either environment (Section 4: "switching does
// not mutate either environment") -- it only writes which one this
// session's cookie points at. An unknown/unavailable id is rejected rather
// than stored, so a stale or forged cookie value can never silently select
// an environment that isn't actually available right now (Section 4:
// "invalid environment identifiers fail safely").
export async function setActiveEnvironment(environmentId: string): Promise<SetActiveEnvironmentResult> {
  const auth = await requireEnvironmentViewer();
  if (!auth.ok) return { ok: false, error: "Not authorized." };

  const available = listAvailableEnvironments();
  if (!available.some((environment) => environment.id === environmentId)) {
    return { ok: false, error: "That environment is not currently available." };
  }

  const cookieStore = await cookies();
  cookieStore.set(ENVIRONMENT_COOKIE, environmentId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  // Every operational page reads the active environment at render time, so
  // switching needs a full revalidation for the change to be visible on
  // next navigation without a hard reload.
  revalidatePath("/", "layout");

  return { ok: true };
}
