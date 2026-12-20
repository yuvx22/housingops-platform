import Link from "next/link";

import AppShell from "@/components/AppShell";
import NewIssueForm from "@/components/issues/NewIssueForm";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import GlassCard from "@/components/ui/GlassCard";
import { getCurrentUser } from "@/lib/auth/dal";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getInspectionItemContext } from "@/lib/queries/inspections";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type NewIssuePageProps = {
  searchParams: Promise<{
    buildingId?: string | string[];
    unitId?: string | string[];
    sourceInspectionId?: string | string[];
    sourceInspectionItemId?: string | string[];
  }>;
};

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewIssuePage({
  searchParams,
}: NewIssuePageProps) {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.issues) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Issues" />
      </AppShell>
    );
  }

  const params = await searchParams;
  const buildingId = getQueryValue(params.buildingId);
  const unitId = getQueryValue(params.unitId);
  const sourceInspectionId = getQueryValue(params.sourceInspectionId);
  const sourceInspectionItemId = getQueryValue(params.sourceInspectionItemId);
  const currentUser = await getCurrentUser();

  // The URL only carries stable IDs (sourceInspectionId/sourceInspectionItemId) —
  // look up the actual finding here so the form can be hydrated with its real
  // space/category/priority/notes/blocker instead of losing that context.
  // getInspectionItemContext is Bayview-only (queries the real database
  // directly) -- for a Simulation-active session this returns undefined
  // rather than a Bayview finding, so "log issue from finding" simply
  // doesn't prefill in Simulation yet; a known, bounded gap (the base "new
  // issue" flow below works regardless).
  const sourceContext = sourceInspectionItemId && repository.descriptor.type === "legacy"
    ? getInspectionItemContext(sourceInspectionItemId)
    : undefined;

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
            href="/issues"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Issues
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">New issue</span>
        </div>

        <PageHeader
          eyebrow="Issue Workflow"
          title="New Issue"
          description="Create a mock operational issue tied to verified housing inventory, room types, and inspection spaces without saving resident data."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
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

        <NewIssueForm
          prefill={{
            buildingId: sourceContext?.inspection.buildingId ?? buildingId,
            unitId: sourceContext?.inspection.unitId ?? unitId,
            sourceInspectionId,
            sourceInspectionItemId,
            space: sourceContext?.item.spaceName,
            category: sourceContext?.item.issueCategory || undefined,
            priority: sourceContext?.item.priority,
            title: sourceContext
              ? `${sourceContext.item.spaceName} — ${sourceContext.item.label}`
              : undefined,
            description: sourceContext?.item.notes || undefined,
            moveInBlocker: sourceContext?.item.moveInBlocker,
          }}
          sourceBanner={
            sourceContext
              ? {
                  inspectionId: sourceContext.inspection.id,
                  inspectionType: sourceContext.inspection.inspectionType,
                  scheduledDate: sourceContext.inspection.scheduledDate,
                  unitIdentifier: sourceContext.inspection.unitIdentifier,
                  spaceName: sourceContext.item.spaceName,
                  label: sourceContext.item.label,
                }
              : undefined
          }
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
