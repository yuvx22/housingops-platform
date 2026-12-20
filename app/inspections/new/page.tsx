import Link from "next/link";

import AppShell from "@/components/AppShell";
import NewInspectionForm from "@/components/inspections/NewInspectionForm";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import GlassCard from "@/components/ui/GlassCard";
import { getCurrentUser } from "@/lib/auth/dal";
import { getActiveRepository } from "@/lib/environment/resolve";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type NewInspectionPageProps = {
  searchParams: Promise<{
    buildingId?: string | string[];
    unitId?: string | string[];
    reinspectionOfId?: string | string[];
  }>;
};

function getQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewInspectionPage({
  searchParams,
}: NewInspectionPageProps) {
  const params = await searchParams;
  const buildingId = getQueryValue(params.buildingId);
  const unitId = getQueryValue(params.unitId);
  const reinspectionOfId = getQueryValue(params.reinspectionOfId);
  const currentUser = await getCurrentUser();
  const repository = await getActiveRepository();
  const isGeneratedEnvironment = repository.descriptor.type === "blueprint-demo" || repository.descriptor.type === "simulation";

  // Demo/Simulation units aren't baked into the client bundle at build time
  // (Bayview's are, via data/inventory-selection.ts) -- computed here,
  // server-side, from the already-compiled Blueprint or the Simulation
  // State University's database, and handed to the form as plain props
  // (Sprint 23, Section 9; extended to Simulation in Phase 3B). Bayview
  // gets undefined and NewInspectionForm falls back to its byte-for-byte
  // original client-side behavior.
  const environmentUnits = isGeneratedEnvironment
    ? (() => {
        const buildings = repository.listEnrichedBuildings();
        const unitsByBuildingId: Record<string, ReturnType<typeof repository.listEnrichedUnits>> = {};
        for (const building of buildings) unitsByBuildingId[building.id] = repository.listEnrichedUnits(building);

        const tree = repository.getInspectionSelectionTree();
        const templatesByUnitId: Record<string, { id: string; name: string; aliases: string[]; items: { id: string; label: string; guidance: string }[] }[]> = {};
        for (const [unitIdKey, selection] of Object.entries(tree.selectionsByUnitId)) {
          templatesByUnitId[unitIdKey] = selection.spaces.map((space) => ({
            id: space.key,
            name: space.displayLabel,
            aliases: space.aliases,
            items: space.checklist,
          }));
        }

        return {
          locations: repository.listLocations(),
          buildings,
          unitsByBuildingId,
          templatesByUnitId,
        };
      })()
    : undefined;

  // Environment-owned decision (Sprint 23 isolation closeout, Section 1):
  // Bayview's repository queries its real live-rename overlay; the demo
  // repository returns empty maps without ever touching Bayview's
  // database. This page never imports lib/queries/inventory-names.ts
  // itself and never loads both sources to discard one.
  const { buildingNames, unitNames } = repository.getDisplayNameOverlays();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/inspections"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Inspections
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">New inspection</span>
        </div>

        <PageHeader
          eyebrow="Inspection Workflow"
          title="New Inspection"
          description="Run a mock space-by-space unit inspection, flag issues, track blockers, and submit a local confirmation without saving resident data."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/inspections"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Review inspections
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
          </div>
        </GlassCard>

        <NewInspectionForm
          prefill={{ buildingId, unitId, reinspectionOfId }}
          currentUser={
            currentUser
              ? { name: currentUser.name, roleLabel: currentUser.roleLabel }
              : null
          }
          buildingNames={buildingNames}
          unitNames={unitNames}
          environmentUnits={environmentUnits}
        />
      </div>
    </AppShell>
  );
}
