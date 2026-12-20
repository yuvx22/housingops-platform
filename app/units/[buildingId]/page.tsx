import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import BuildingPressureCard from "@/components/readiness/BuildingPressureCard";
import MiniBuildingStack from "@/components/readiness/MiniBuildingStack";
import ReadinessLegend from "@/components/readiness/ReadinessLegend";
import { readinessStatusBg } from "@/components/readiness/readinessColors";
import BuildingDetailWorkspace from "@/components/units/BuildingDetailWorkspace";
import UnitSummaryCard from "@/components/units/UnitSummaryCard";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import ProgressRing from "@/components/ui/ProgressRing";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import { getBuildingReadinessSummary, readinessStatuses, type UnitBuilding } from "@/data/units";
import { getActiveRepository } from "@/lib/environment/resolve";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type BuildingPageProps = {
  params: Promise<{
    buildingId: string;
  }>;
};

const numberFormatter = new Intl.NumberFormat("en-US");

const statusStyles = readinessStatusBg;

function getBuildingCategoryLabel(building: UnitBuilding) {
  if (building.buildingType === "residence_hall") return "Residence Hall";
  if (building.buildingType === "crestline" && building.floorPlanMix.Townhome) {
    return "Townhome";
  }
  if (building.buildingType === "crestline") return "Crestline Apartment";

  return "Apartment";
}

export default async function BuildingPage({ params }: BuildingPageProps) {
  const { buildingId } = await params;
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
            title="Building not found"
            description="This building record is not available in the current mock inventory."
          />

          <EmptyState
            title="Return to the Units workspace"
            description="Use the building list to choose an active location in the current environment and continue reviewing readiness."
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

  const units = repository.listEnrichedUnits(building);
  const summary = getBuildingReadinessSummary(units);
  const floors = repository.listEnrichedFloors(building, units);
  const readiness = Math.round((building.readyUnits / building.totalUnits) * 100);
  const inspectionProgress = Math.round(
    (summary.inspectedUnits / summary.totalUnits) * 100,
  );
  const activeCategoryCounts = Object.entries(summary.categoryCounts).filter(
    ([category, count]) => category !== "None" && count > 0,
  );
  const floorPlanMix = Object.entries(building.floorPlanMix).sort(
    ([firstPlan], [secondPlan]) => firstPlan.localeCompare(secondPlan),
  );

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
          eyebrow={`${building.location} / ${building.housingArea}`}
          title={building.name}
          description="Review verified structural inventory with deterministic mock readiness, inspection progress, and open work."
          badges={<VerifiedInventoryBadge />}
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href={`/inspections/new?buildingId=${building.id}`}
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Start inspection
            </QuickActionLink>
            <QuickActionLink
              href={`/issues/new?buildingId=${building.id}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href={`/tasks/new?buildingId=${building.id}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href="/administration"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Review inventory audit
            </QuickActionLink>
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-400">
                {building.campus}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {building.location} / {building.housingArea}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {getBuildingCategoryLabel(building)} / Verified structural inventory
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <ProgressRing
                value={readiness}
                size={112}
                strokeWidth={9}
                sublabel="Readiness"
                tone={readiness >= 70 ? "cyan" : readiness >= 40 ? "amber" : "red"}
              />
              <ProgressRing
                value={inspectionProgress}
                size={112}
                strokeWidth={9}
                sublabel="Inspection progress"
                tone="emerald"
              />
            </div>
          </div>
        </MotionSection>

        <section className="mb-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <UnitSummaryCard
            label="Physical Units/Rooms"
            value={numberFormatter.format(building.totalUnits)}
            helper="In this building"
          />
          <UnitSummaryCard
            label="Standard Labels"
            value={numberFormatter.format(building.standardLabelCount)}
            helper="Bedrooms, rooms, and bed labels"
          />
          <UnitSummaryCard
            label="Floors"
            value={numberFormatter.format(building.floorCount)}
            helper={`${numberFormatter.format(building.commonSpaceCount)} common spaces`}
          />
          <UnitSummaryCard
            label="Shared Groups"
            value={numberFormatter.format(building.sharedRelationshipCount)}
            helper="Shared bath/suite relationships"
          />
        </section>

        <section className="mb-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <UnitSummaryCard
            label="Ready"
            value={numberFormatter.format(building.readyUnits)}
            helper={`${numberFormatter.format(summary.statusCounts["Provisionally Ready"])} provisional`}
          />
          <UnitSummaryCard
            label="Open Issues"
            value={numberFormatter.format(summary.openIssueCount)}
            helper="Across active work"
          />
          <UnitSummaryCard
            label="Blockers"
            value={numberFormatter.format(summary.blockerCount)}
            helper="Needs work or reinspection"
          />
          <UnitSummaryCard
            label="Not Inspected"
            value={numberFormatter.format(summary.statusCounts["Not Inspected"])}
            helper="Awaiting first pass"
          />
        </section>

        <section className="mb-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
          <MotionSection
            padding="p-6"
            eyebrow="Readiness Distribution"
            title="Unit status mix"
            helper={`${numberFormatter.format(summary.totalUnits)} total units`}
          >
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
              {readinessStatuses.map((status) => {
                const count = summary.statusCounts[status];
                const width = (count / summary.totalUnits) * 100;

                return (
                  <div
                    key={status}
                    className={statusStyles[status]}
                    style={{ width: `${width}%` }}
                    title={`${status}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {readinessStatuses.map((status) => (
                <div
                  key={status}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${statusStyles[status]}`}
                    />
                    <span className="text-sm font-medium text-slate-300">
                      {status}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-slate-100">
                    {numberFormatter.format(summary.statusCounts[status])}
                  </span>
                </div>
              ))}
            </div>
          </MotionSection>

          <MotionSection
            padding="p-6"
            delay={0.08}
            eyebrow="Blocker Counts"
            title="Active work categories"
          >
            <div className="space-y-3">
              {activeCategoryCounts.length > 0 ? (
                activeCategoryCounts.slice(0, 6).map(([category, count]) => (
                  <div
                    key={category}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3"
                  >
                    <span className="text-sm font-medium text-slate-300">
                      {category}
                    </span>
                    <span className="text-sm font-semibold text-cyan-300">
                      {numberFormatter.format(count)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm leading-6 text-slate-400">
                  No active blocker categories are present in this building&apos;s
                  current mock operations overlay.
                </div>
              )}
            </div>
          </MotionSection>
        </section>

        <MotionSection
          padding="p-6"
          className="mb-6"
          eyebrow="Verified Structure"
          title="Floor-plan mix"
          helper="Label counts from verified room/unit structure"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {floorPlanMix.map(([floorPlan, count]) => (
              <div
                key={floorPlan}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <p className="text-sm font-medium text-slate-400">
                  {floorPlan}
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-100">
                  {numberFormatter.format(count ?? 0)}
                </p>
              </div>
            ))}
          </div>
        </MotionSection>

        <section className="mb-6 grid gap-5 lg:grid-cols-3">
          <GlassCard padding="p-5">
            <p className="text-sm font-medium text-cyan-400">
              Next Action
            </p>
            <h3 className="mt-2 text-lg font-semibold text-slate-50">
              Clear readiness blockers
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Prioritize units marked needs work or reinspection required
              before moving provisional units to move-in ready.
            </p>
          </GlassCard>

          <GlassCard padding="p-5" delay={0.05}>
            <p className="text-sm font-medium text-cyan-400">
              Next Action
            </p>
            <h3 className="mt-2 text-lg font-semibold text-slate-50">
              Finish first-pass inspections
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Dispatch the RA inspection team to not inspected floors and
              update issue categories as blockers are found.
            </p>
          </GlassCard>

          <GlassCard padding="p-5" delay={0.1}>
            <p className="text-sm font-medium text-cyan-400">
              Next Action
            </p>
            <h3 className="mt-2 text-lg font-semibold text-slate-50">
              Coordinate vendor escorts
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Group pest, mold, paint, and appliance work into escort-ready
              batches for daily vendor schedules.
            </p>
          </GlassCard>
        </section>

        <section className="mb-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
          <MotionSection
            padding="p-6"
            eyebrow="Building Visual Summary"
            title="Floor stack and common spaces"
          >
            <ReadinessLegend className="mb-4" />
            <MiniBuildingStack floors={floors} />
          </MotionSection>

          <MotionSection
            padding="p-6"
            delay={0.08}
            eyebrow="Building Visual Summary"
            title="Issue and task pressure"
          >
            <BuildingPressureCard
              categoryCounts={summary.categoryCounts}
              openIssueCount={summary.openIssueCount}
              blockerCount={summary.blockerCount}
            />
          </MotionSection>
        </section>

        <BuildingDetailWorkspace building={building} units={units} />
      </div>
    </AppShell>
  );
}
