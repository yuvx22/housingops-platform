import { NextResponse } from "next/server";

import { getOperationalClock } from "@/lib/clock";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { listAvailableEnvironments } from "@/lib/environment/registry";
import { resolveActiveEnvironment } from "@/lib/environment/resolve";

// DB-backed: must run per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();

  // Pre-existing contract (Batch 17, e2e/smoke.spec.ts): signed-out callers
  // get exactly { user: null }, 200, never a 401 -- unchanged by Sprint 23.
  // Environment info is visible to every signed-in user (Section 4: nobody
  // should be able to forget they're in a demo), but a signed-out visitor
  // has no session to attach it to and no use for it.
  if (!user) {
    return NextResponse.json({ user: null });
  }

  const environment = await resolveActiveEnvironment();

  // Which environment is active is visible to every signed-in user -- but
  // the list of OTHER available environments (i.e. the ability to switch)
  // is only meaningful to someone who can actually act on it.
  const canManageEnvironment = Boolean(getRolePermissions(user.roleKey)?.canAccessAdministration);

  // Simulated date (Phase 3B) -- so the account panel can show it without a
  // second round trip. Only ever computed for the Simulation environment;
  // Bayview/demo sessions never touch the simulation clock at all.
  const simulatedDate = environment.type === "simulation" ? getOperationalClock("simulation").today() : undefined;

  return NextResponse.json({
    user: { name: user.name, roleLabel: user.roleLabel },
    environment,
    simulatedDate,
    availableEnvironments: canManageEnvironment ? listAvailableEnvironments() : [],
  });
}
