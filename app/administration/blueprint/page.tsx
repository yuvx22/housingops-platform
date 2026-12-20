import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import BlueprintPreview from "@/components/administration/BlueprintPreview";
import EnvironmentSwitcherCard from "@/components/administration/EnvironmentSwitcherCard";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { canManageDemoEnvironment } from "@/lib/blueprint/authorization";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { listAvailableEnvironments } from "@/lib/environment/registry";
import { resolveActiveEnvironment } from "@/lib/environment/resolve";

// Blueprint Lite preview (Sprint 22, Section 8) -- internal/developer-facing
// only. Establishes the foundation for the future Housing Blueprint Studio
// without attempting its 3D visualization (Section 15/16).
export const dynamic = "force-dynamic";

export default async function BlueprintAdministrationPage() {
  const currentUser = await getCurrentUser();
  const permissions = getRolePermissions(currentUser?.roleKey);

  if (!permissions?.canAccessAdministration) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <PageHeader
            eyebrow="University Housing Operations"
            title="Blueprint Lite"
            description="Upload, validate, and preview a HousingOps Blueprint onboarding workbook, then generate an isolated demo environment from it."
          />
          <EmptyState
            icon={<ShieldAlert size={22} />}
            title={currentUser ? "Restricted to Supervisor and Admin roles" : "Sign in required"}
            description={
              currentUser
                ? `${currentUser.roleLabel} accounts don't have access to Blueprint Lite. Sign in as a Supervisor or Admin.`
                : "Sign in as a Supervisor or Admin to use Blueprint Lite."
            }
            actions={
              <Link
                href={currentUser ? "/administration" : "/login"}
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                {currentUser ? "Back to Administration" : "Sign in"}
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const activeEnvironment = await resolveActiveEnvironment();
  const availableEnvironments = listAvailableEnvironments();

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
          <span className="text-slate-400">Blueprint Lite</span>
        </div>

        <PageHeader
          eyebrow="University Housing Operations"
          title="Blueprint Lite"
          description="Upload, validate, and preview a HousingOps Blueprint onboarding workbook, then generate an isolated demo environment from it. Nothing here touches Bayview Housing's live data."
        />

        <EnvironmentBanner descriptor={activeEnvironment} />

        <div className="mb-8">
          <EnvironmentSwitcherCard activeEnvironment={activeEnvironment} availableEnvironments={availableEnvironments} />
        </div>

        <div className="mt-8">
          <BlueprintPreview canManageDemoEnvironment={canManageDemoEnvironment(currentUser?.roleKey)} />
        </div>
      </div>
    </AppShell>
  );
}
