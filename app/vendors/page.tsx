import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import SimulationVendorsWorkspace from "@/components/vendors/SimulationVendorsWorkspace";
import VendorsWorkspace from "@/components/vendors/VendorsWorkspace";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import {
  getVendorBuildingImpact,
  getVendorCategories,
  getVendors,
  getVendorWorkOrders,
} from "@/lib/queries/vendors";
import {
  getSimulationOpenIssuesForWorkOrder,
  getSimulationVendorOptions,
  getSimulationWorkOrders,
} from "@/lib/queries/workOrders";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function VendorsPage() {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.vendors) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Vendors" />
      </AppShell>
    );
  }

  if (repository.descriptor.type === "simulation") {
    const dataResult = await withOperationalContext((context) => ({
      vendors: getSimulationVendorOptions(context),
      workOrders: getSimulationWorkOrders(context),
      openIssues: getSimulationOpenIssuesForWorkOrder(context),
    }));
    const { vendors: simVendors, workOrders: simWorkOrders, openIssues } =
      "error" in dataResult ? { vendors: [], workOrders: [], openIssues: [] } : dataResult;

    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <EnvironmentBanner descriptor={repository.descriptor} />

          <PageHeader
            eyebrow="University Housing Operations"
            title="Vendors"
            description="Create and track real, persisted work orders against the Simulation State University's vendor catalog."
          />

          <SimulationVendorsWorkspace vendors={simVendors} workOrders={simWorkOrders} openIssues={openIssues} />
        </div>
      </AppShell>
    );
  }

  const vendors = getVendors();
  const workOrders = getVendorWorkOrders();
  const vendorCategories = getVendorCategories();
  const buildingImpact = getVendorBuildingImpact();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <PageHeader
          eyebrow="University Housing Operations"
          title="Vendors"
          description="Coordinate vendors, work orders, issue follow-up, building coverage, and readiness blockers from one mock operations workspace."
          badges={<DemoDataBadge />}
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/tasks/new"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href="/issues/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
          </div>
        </GlassCard>

        <VendorsWorkspace
          vendors={vendors}
          workOrders={workOrders}
          vendorCategories={vendorCategories}
          buildingImpact={buildingImpact}
        />
      </div>
    </AppShell>
  );
}
