import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import AuditLogWorkspace from "@/components/administration/AuditLogWorkspace";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getAuditLogActorOptions, getAuditLogEntries } from "@/lib/queries/audit-log";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const currentUser = await getCurrentUser();
  const permissions = getRolePermissions(currentUser?.roleKey);

  if (!permissions?.canAccessAdministration) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <PageHeader
            eyebrow="University Housing Operations"
            title="Audit Log"
            description="Review every human and AI mutation recorded across HousingOps."
          />

          <EmptyState
            icon={<ShieldAlert size={22} />}
            title={currentUser ? "Restricted to Supervisor and Admin roles" : "Sign in required"}
            description={
              currentUser
                ? `${currentUser.roleLabel} accounts don't have access to the audit log. Sign in as a Supervisor or Admin to review it.`
                : "Sign in as a Supervisor or Admin to review the audit log."
            }
            actions={
              <Link
                href={currentUser ? "/" : "/login"}
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                {currentUser ? "Back to Dashboard" : "Sign in"}
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const entries = getAuditLogEntries();
  const actorOptions = getAuditLogActorOptions(entries);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link href="/" className="font-medium text-cyan-400 hover:text-cyan-300">
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <Link href="/administration" className="font-medium text-cyan-400 hover:text-cyan-300">
            Administration
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Audit Log</span>
        </div>

        <PageHeader
          eyebrow="University Housing Operations"
          title="Audit Log"
          description="Every mutation recorded across HousingOps — who made it, when, human or AI, and what changed. Read-only."
          badges={<VerifiedInventoryBadge />}
        />

        <AuditLogWorkspace entries={entries} actorOptions={actorOptions} />
      </div>
    </AppShell>
  );
}
