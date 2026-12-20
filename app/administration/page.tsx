import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import EnvironmentSwitcherCard from "@/components/administration/EnvironmentSwitcherCard";
import InventoryAdminEditor from "@/components/administration/InventoryAdminEditor";
import InventoryVerificationReports from "@/components/administration/InventoryVerificationReports";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import ReportExportLinks from "@/components/shared/ReportExportLinks";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import {
  getAvailableFloorPlansByBuildingReport,
  getBuildingInventoryDetailReport,
  getPhysicalInventorySummaryReport,
  getRealInventoryAudit,
  getStarRezFloorPlanComparisonReport,
} from "@/core/inventory/import/real-inventory-template";
import { loadAdminBuildingDetail } from "@/lib/actions/inventory-admin";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { listAvailableEnvironments } from "@/lib/environment/registry";
import { resolveActiveEnvironment } from "@/lib/environment/resolve";
import { getAdminBuildingDetail, getAdminBuildings } from "@/lib/queries/inventory-admin";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const currentUser = await getCurrentUser();
  const permissions = getRolePermissions(currentUser?.roleKey);

  if (!permissions?.canAccessAdministration) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <PageHeader
            eyebrow="University Housing Operations"
            title="Administration"
            description="Review verified inventory reports, configuration tools, and structural audit results."
          />

          <EmptyState
            icon={<ShieldAlert size={22} />}
            title={currentUser ? "Restricted to Supervisor and Admin roles" : "Sign in required"}
            description={
              currentUser
                ? `${currentUser.roleLabel} accounts don't have access to Administration. Sign in as a Supervisor or Admin to review inventory audits and configuration tools.`
                : "Sign in as a Supervisor or Admin to review inventory audits and configuration tools."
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

  const activeEnvironment = await resolveActiveEnvironment();
  const availableEnvironments = listAvailableEnvironments();

  const audit = getRealInventoryAudit();
  const floorPlanReport = getAvailableFloorPlansByBuildingReport();
  const physicalSummary = getPhysicalInventorySummaryReport();
  const comparisonReport = getStarRezFloorPlanComparisonReport();
  const buildingDetails = audit.buildings
    .map((building) => getBuildingInventoryDetailReport(building.buildingId))
    .filter((building) => building !== undefined);
  const adminBuildings = permissions.canEditInventory ? getAdminBuildings() : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Administration</span>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Inventory verification</span>
        </div>

        <PageHeader
          eyebrow="University Housing Operations"
          title="Administration"
          description="Review verified inventory reports, structural audit results, and (Admin only) real inventory editing tools."
          badges={<VerifiedInventoryBadge />}
        />

        <EnvironmentBanner descriptor={activeEnvironment} />

        <div className="mb-8">
          <EnvironmentSwitcherCard activeEnvironment={activeEnvironment} availableEnvironments={availableEnvironments} />
        </div>

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/units"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              View inventory workspace
            </QuickActionLink>
            <QuickActionLink
              href="/inspections/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Start inspection
            </QuickActionLink>
            <QuickActionLink
              href="/issues/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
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
              href="/administration/audit-log"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View audit log
            </QuickActionLink>
            <QuickActionLink
              href="/administration/blueprint"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Blueprint Lite
            </QuickActionLink>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-800 pt-4">
            <ReportExportLinks
              label="Portfolio readiness report:"
              pdfHref="/api/reports/building-readiness"
              csvHref="/api/reports/building-readiness?format=csv"
            />
            <ReportExportLinks
              label="Inventory audit report:"
              pdfHref="/api/reports/inventory-audit"
              csvHref="/api/reports/inventory-audit?format=csv"
            />
          </div>
        </GlassCard>

        <InventoryVerificationReports
          audit={audit}
          floorPlanReport={floorPlanReport}
          physicalSummary={physicalSummary}
          buildingDetails={buildingDetails}
          comparisonReport={comparisonReport}
        />

        {permissions.canEditInventory ? (
          <div className="mt-12 border-t border-slate-800 pt-8">
            <InventoryAdminEditor
              buildings={adminBuildings}
              initialDetail={adminBuildings[0] ? (getAdminBuildingDetail(adminBuildings[0].id) ?? null) : null}
              loadBuildingDetail={loadAdminBuildingDetail}
            />
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
