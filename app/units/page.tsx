import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import UnitsWorkspace from "@/components/units/UnitsWorkspace";
import { getActiveRepository } from "@/lib/environment/resolve";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function UnitsPage() {
  // Environment-agnostic: the SAME Units application renders either
  // Bayview Housing or a Blueprint demo environment depending on which
  // repository resolveActiveEnvironment() hands back (Sprint 23, Section 7)
  // -- this page never imports lib/queries/units.ts or data/units.ts
  // itself.
  const repository = await getActiveRepository();

  // unitSearchTerms is computed here (server-only) rather than in the client
  // search filter so the client component never needs to call back into the
  // DB-backed enrichment layer — it just searches the already-current names
  // it was handed.
  const buildings = repository.listEnrichedBuildings().map((building) => ({
    ...building,
    unitSearchTerms: repository.listEnrichedUnits(building).flatMap((unit) => [
      unit.identifier,
      unit.layoutType,
    ]),
  }));

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <PageHeader
          eyebrow="University Housing Operations"
          title="Units"
          description="Review verified structural inventory, readiness status, and location-level progress without resident personal data."
          badges={
            <>
              <VerifiedInventoryBadge />
              <DemoDataBadge />
            </>
          }
        />

        <UnitsWorkspace buildings={buildings} />
      </div>
    </AppShell>
  );
}
