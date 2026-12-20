import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import SupervisorChat from "@/components/assistant/SupervisorChat";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const currentUser = await getCurrentUser();
  const permissions = getRolePermissions(currentUser?.roleKey);

  if (!permissions?.canAccessAdministration) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <PageHeader
            eyebrow="University Housing Operations"
            title="Operations Assistant"
            description="Ask operational questions and get grounded, source-cited answers from real portfolio data."
          />

          <EmptyState
            icon={<ShieldAlert size={22} />}
            title={currentUser ? "Restricted to Supervisor and Admin roles" : "Sign in required"}
            description={
              currentUser
                ? `${currentUser.roleLabel} accounts don't have access to the operations assistant. Sign in as a Supervisor or Admin to use it.`
                : "Sign in as a Supervisor or Admin to use the operations assistant."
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

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <PageHeader
          eyebrow="University Housing Operations"
          title="Operations Assistant"
          description="Ask about readiness risk, today's priorities, vendor blockers, or walkthrough-ready units. Every answer is grounded in real portfolio data and cites the records it used — it never changes anything on its own."
        />

        <SupervisorChat />
      </div>
    </AppShell>
  );
}
