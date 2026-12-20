import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnitCheckoutCard from "@/components/units/UnitCheckoutCard";
import UnitDetailSection from "@/components/units/UnitDetailSection";
import UnitIssueCard from "@/components/units/UnitIssueCard";
import UnitSpaceCard from "@/components/units/UnitSpaceCard";
import UnitSummaryCard from "@/components/units/UnitSummaryCard";
import UnitWorkCard from "@/components/units/UnitWorkCard";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import ProgressRing from "@/components/ui/ProgressRing";
import StatusPill, { getReadinessTone } from "@/components/ui/StatusPill";
import TimelinePanel from "@/components/ui/TimelinePanel";
import { getCheckoutsForUnit } from "@/lib/queries/checkout";
import { getActiveRepository } from "@/lib/environment/resolve";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type UnitPageProps = {
  params: Promise<{
    buildingId: string;
    unitId: string;
  }>;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default async function UnitPage({ params }: UnitPageProps) {
  const { buildingId, unitId } = await params;
  const repository = await getActiveRepository();
  const building = repository.getEnrichedBuildingById(buildingId);

  if (!building) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <EnvironmentBanner descriptor={repository.descriptor} />

          <Link
            href="/units"
            className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
          >
            Back to Units
          </Link>

          <PageHeader
            eyebrow="University Housing Operations"
            title="Unit not found"
            description="This unit record is not available in the current mock inventory."
          />

          <EmptyState
            title="Choose an active unit or room"
            description="The requested building is not in the verified inventory adapter. Return to the Units workspace to continue from a known record."
            actions={
              <Link
                href="/units"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View Units
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const detail = repository.getUnitOperationalDetail(building, unitId);

  if (!detail) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <EnvironmentBanner descriptor={repository.descriptor} />

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link
              href="/units"
              className="font-medium text-cyan-400 hover:text-cyan-300"
            >
              Units
            </Link>
            <span className="text-slate-600">/</span>
            <Link
              href={`/units/${building.id}`}
              className="font-medium text-cyan-400 hover:text-cyan-300"
            >
              {building.name}
            </Link>
          </div>

          <PageHeader
            eyebrow={`${building.location} / ${building.housingType}`}
            title="Unit not found"
            description="Use the parent building page to select an active unit record."
          />

          <EmptyState
            title="Unit or room unavailable"
            description={`This unit ID is not present under ${building.name}. Open the parent building page to search the verified unit list.`}
            actions={
              <Link
                href={`/units/${building.id}`}
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View {building.name}
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const {
    unit,
    readinessScore,
    moveInBlockerCount,
    spaces,
    openIssues,
    inspectionHistory,
    reinspectionChains,
    assignedWork,
    readinessChecklist,
    recentActivity,
  } = detail;

  // Checkout is not a demo-scoped capability (Section 13) -- querying
  // Bayview's real, unscoped checkout table while a demo unit is active
  // would only happen to return nothing because the id spaces never
  // collide, which is a lucky accident, not a real isolation guarantee.
  // Gate it explicitly on the environment's own capability instead.
  const checkouts = repository.descriptor.capabilities.checkout ? getCheckoutsForUnit(unit.id) : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/units"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Units
          </Link>
          <span className="text-slate-600">/</span>
          <Link
            href={`/units/${building.id}`}
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            {building.name}
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{unit.identifier}</span>
        </div>

        <PageHeader
          eyebrow={`${building.location} / ${building.housingType}`}
          title={unit.identifier}
          description="Review unit readiness, space-level inspection status, open work, and turn activity without resident personal data."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href={`/inspections/new?buildingId=${building.id}&unitId=${unit.id}`}
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Start inspection
            </QuickActionLink>
            <QuickActionLink
              href={`/issues/new?buildingId=${building.id}&unitId=${unit.id}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href={`/tasks/new?buildingId=${building.id}&unitId=${unit.id}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create task
            </QuickActionLink>
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className="text-sm font-medium text-slate-400">
                Unit Profile
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {building.name} / {unit.floor}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {unit.layoutType} layout in {building.campus}
              </p>
            </div>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <ProgressRing
                value={readinessScore}
                size={104}
                strokeWidth={9}
                sublabel="Readiness score"
                tone={readinessScore >= 70 ? "cyan" : readinessScore >= 40 ? "amber" : "red"}
              />

              <div className="flex flex-wrap gap-3">
                <StatusPill tone={getReadinessTone(unit.readinessStatus)} dot>
                  {unit.readinessStatus}
                </StatusPill>
                <StatusPill tone="neutral">{unit.assignedTeam}</StatusPill>
                <StatusPill tone="neutral">Due {unit.dueWindow}</StatusPill>
              </div>
            </div>
          </div>
        </MotionSection>

        <section className="mb-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <UnitSummaryCard
            label="Open Issues"
            value={numberFormatter.format(unit.openIssueCount)}
            helper="Current unit records"
          />
          <UnitSummaryCard
            label="Move-In Blockers"
            value={numberFormatter.format(moveInBlockerCount)}
            helper="Checklist items blocking approval"
          />
          <UnitSummaryCard
            label="Last Inspection"
            value={unit.lastInspectionDate}
            helper="Most recent unit review"
          />
          <UnitSummaryCard
            label="Due Window"
            value={unit.dueWindow}
            helper={unit.assignedTeam}
          />
        </section>

        <div className="grid gap-6">
          <UnitDetailSection
            eyebrow="Space Review"
            title="Spaces"
            helper={`${spaces.length} spaces tracked`}
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {spaces.map((space, index) => (
                <UnitSpaceCard key={space.id} space={space} delay={Math.min(index, 8) * 0.03} />
              ))}
            </div>
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Issue Queue"
            title="Open issues"
            helper={`${openIssues.length} active issues`}
          >
            {openIssues.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {openIssues.map((issue, index) => (
                  <UnitIssueCard key={issue.id} issue={issue} delay={Math.min(index, 8) * 0.03} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                No open issues are currently attached to this unit.
              </div>
            )}
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Checkout Record"
            title="Checkout history"
            helper={`${checkouts.length} checkout record(s)`}
          >
            {checkouts.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {checkouts.map((checkout, index) => (
                  <UnitCheckoutCard key={checkout.id} checkout={checkout} delay={Math.min(index, 8) * 0.03} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                No checkout records are attached to this unit yet.
              </div>
            )}
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Inspection Record"
            title="Inspection history"
          >
            <div className="space-y-3">
              {inspectionHistory.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-semibold text-slate-100">
                        {item.scope}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {item.notes}
                      </p>
                    </div>
                    <div className="text-sm sm:text-right">
                      <p className="font-medium text-cyan-300">{item.date}</p>
                      <p className="mt-1 text-slate-500">{item.result}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Reinspection Record"
            title="Reinspection history"
            helper={`${reinspectionChains.length} reinspection chain(s)`}
          >
            {reinspectionChains.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                No reinspections have been started for this unit yet.
              </div>
            ) : (
              <div className="space-y-6">
                {reinspectionChains.map((chain) => (
                  <TimelinePanel key={chain[0].id} steps={chain} />
                ))}
              </div>
            )}
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Work Coordination"
            title="Tasks and assigned work"
            helper={`${assignedWork.length} work items`}
          >
            <div className="grid gap-4 md:grid-cols-2">
              {assignedWork.map((work, index) => (
                <UnitWorkCard key={work.id} work={work} delay={Math.min(index, 8) * 0.03} />
              ))}
            </div>
          </UnitDetailSection>

          <UnitDetailSection
            eyebrow="Move-In Controls"
            title="Readiness checklist"
          >
            <div className="grid gap-3 md:grid-cols-2">
              {readinessChecklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <div>
                    <p className="font-medium text-slate-100">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.blockingMoveIn
                        ? "Blocks move-in until complete"
                        : "Readiness support item"}
                    </p>
                  </div>
                  <StatusPill tone={item.complete ? "cyan" : "amber"}>
                    {item.complete ? "Complete" : "Open"}
                  </StatusPill>
                </div>
              ))}
            </div>
          </UnitDetailSection>

          <UnitDetailSection eyebrow="Activity" title="Recent activity">
            <div className="space-y-3">
              {recentActivity.map((activity) => (
                <article
                  key={activity.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />
                    <div>
                      <p className="font-medium text-slate-100">
                        {activity.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {activity.description}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {activity.time}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </UnitDetailSection>
        </div>
      </div>
    </AppShell>
  );
}
