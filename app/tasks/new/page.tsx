import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import NewTaskForm from "@/components/tasks/NewTaskForm";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import GlassCard from "@/components/ui/GlassCard";
import { getCurrentUser } from "@/lib/auth/dal";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getHousingIssues } from "@/lib/queries/issues";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type NewTaskPageProps = {
  searchParams: Promise<{
    buildingId?: string | string[];
    unitId?: string | string[];
    issueId?: string | string[];
  }>;
};

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewTaskPage({ searchParams }: NewTaskPageProps) {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.tasks) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Tasks" />
      </AppShell>
    );
  }

  const params = await searchParams;
  const buildingId = getQueryValue(params.buildingId);
  const unitId = getQueryValue(params.unitId);
  const issueId = getQueryValue(params.issueId);
  const currentUser = await getCurrentUser();
  const issuesResult = await withOperationalContext((context) => getHousingIssues(context));
  const issues = "error" in issuesResult ? [] : issuesResult;

  const isGeneratedEnvironment = repository.descriptor.type === "blueprint-demo" || repository.descriptor.type === "simulation";
  const environmentUnits = isGeneratedEnvironment
    ? (() => {
        const buildings = repository.listEnrichedBuildings();
        const unitsByBuildingId: Record<string, ReturnType<typeof repository.listEnrichedUnits>> = {};
        for (const building of buildings) unitsByBuildingId[building.id] = repository.listEnrichedUnits(building);

        return { locations: repository.listLocations(), buildings, unitsByBuildingId };
      })()
    : undefined;
  const { buildingNames: environmentBuildingNames, unitNames: environmentUnitNames } = repository.getDisplayNameOverlays();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/tasks"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Tasks
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">New task</span>
        </div>

        <PageHeader
          eyebrow="Task Workflow"
          title="New Task"
          description="Create a local mock task tied to verified housing inventory, inspectable spaces, and optional issue follow-up."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/tasks"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Review tasks
            </QuickActionLink>
            <QuickActionLink
              href="/issues"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Review issues
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
          </div>
        </GlassCard>

        <NewTaskForm
          prefill={{ buildingId, unitId, issueId }}
          issues={issues}
          currentUser={
            currentUser
              ? { name: currentUser.name, roleLabel: currentUser.roleLabel }
              : null
          }
          buildingNames={environmentBuildingNames}
          unitNames={environmentUnitNames}
          environmentUnits={environmentUnits}
        />
      </div>
    </AppShell>
  );
}
