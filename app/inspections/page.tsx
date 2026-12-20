import AppShell from "@/components/AppShell";
import InspectionsWorkspace from "@/components/inspections/InspectionsWorkspace";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getInspectionRecords } from "@/lib/queries/inspections";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function InspectionsPage() {
  // Inspections themselves ARE demo-scoped (Section 9) -- an inspection run
  // against a demo unit is really saved to db/demo.db and really affects
  // that unit's readiness. This history/browsing list, specifically, isn't
  // wired to read from demo.db yet (Section 22/23 scope boundary) -- rather
  // than have it silently show Bayview's real inspection history while a
  // demo environment is active, it says so honestly.
  const repository = await getActiveRepository();
  if (repository.descriptor.type === "blueprint-demo") {
    return (
      <AppShell>
        <UnsupportedInDemo
          descriptor={repository.descriptor}
          moduleName="Inspections"
          reason="Inspections you run against this demo environment ARE saved and reflected in Units and Readiness -- this history list just isn't wired to show them yet."
        />
      </AppShell>
    );
  }

  const inspections = getInspectionRecords();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <PageHeader
          eyebrow="University Housing Operations"
          title="Inspections"
          description="Review inspection progress, failed items, reinspections, and readiness blockers tied to verified housing inventory."
          badges={
            <>
              <VerifiedInventoryBadge />
              <DemoDataBadge />
            </>
          }
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/inspections/new"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              New inspection
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
            <QuickActionLink
              href="/issues"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Review issues
            </QuickActionLink>
          </div>
        </GlassCard>

        <InspectionsWorkspace inspections={inspections} />
      </div>
    </AppShell>
  );
}
