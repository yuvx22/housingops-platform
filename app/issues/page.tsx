import AppShell from "@/components/AppShell";
import IssuesWorkspace from "@/components/issues/IssuesWorkspace";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getHousingIssues } from "@/lib/queries/issues";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function IssuesPage() {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.issues) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Issues" />
      </AppShell>
    );
  }

  const issuesResult = await withOperationalContext((context) => getHousingIssues(context));
  const issues = "error" in issuesResult ? [] : issuesResult;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <PageHeader
          eyebrow="University Housing Operations"
          title="Issues"
          description="Monitor maintenance, housekeeping, safety, and readiness issues across housing locations."
          badges={<DemoDataBadge />}
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/issues/new"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href="/tasks/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
          </div>
        </GlassCard>

        <IssuesWorkspace issues={issues} />
      </div>
    </AppShell>
  );
}
