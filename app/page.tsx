import {
  Building2,
  Flame,
  Layers,
  ListTodo,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";

import ActivityItem from "@/components/ActivityItem";
import AppShell from "@/components/AppShell";
import MetricCard from "@/components/MetricCard";
import MotionMetricCard from "@/components/motion/MotionMetricCard";
import QuickActionLink from "@/components/motion/QuickActionLink";
import DemoDashboard from "@/components/environment/DemoDashboard";
import AreaReadinessBoard from "@/components/readiness/AreaReadinessBoard";
import ReadinessLegend from "@/components/readiness/ReadinessLegend";
import ReadinessBar from "@/components/ReadinessBar";
import CommandPanel from "@/components/ui/CommandPanel";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import MotionSection from "@/components/ui/MotionSection";
import RiskBadge from "@/components/ui/RiskBadge";
import StatusPill, { getPriorityTone } from "@/components/ui/StatusPill";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import { getBuildingReadinessSummary, type UnitReadinessStatus } from "@/data/units";
import { getOperationalClock } from "@/lib/clock";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getCheckoutReadinessSignal } from "@/lib/queries/checkout";
import { getHousingIssues } from "@/lib/queries/issues";
import { getHousingTasks } from "@/lib/queries/tasks";
import {
  getBuildingReadinessBoard,
  getEnrichedBuildingUnits,
  getEnrichedUnitBuildings,
} from "@/lib/queries/units";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

const numberFormatter = new Intl.NumberFormat("en-US");

const readinessStatusStyles: Record<UnitReadinessStatus, string> = {
  Ready: "bg-cyan-500",
  "Provisionally Ready": "bg-emerald-400",
  "Needs Work": "bg-amber-400",
  "Reinspection Required": "bg-sky-400",
  "Not Inspected": "bg-slate-600",
};

function getReadinessPercentForArea(
  buildings: ReturnType<typeof getEnrichedUnitBuildings>,
  area: string,
) {
  const areaBuildings = buildings.filter((building) => building.housingArea === area);
  const totalUnits = areaBuildings.reduce((total, building) => total + building.totalUnits, 0);
  const readyUnits = areaBuildings.reduce((total, building) => total + building.readyUnits, 0);

  if (totalUnits === 0) {
    return 0;
  }

  return Math.round((readyUnits / totalUnits) * 100);
}

function getDateValue(date: string) {
  return new Date(`${date}T00:00:00`).getTime();
}

export default async function Home() {
  // Single centralized dispatch point (Sprint 23, Section 1) -- not a
  // scattered `if (demo) {...} else {...}` sprinkled through the rest of
  // this page. Bayview's dashboard below is completely unmodified from
  // before this sprint; the demo environment gets an entirely separate,
  // honest view (see DemoDashboard's own comment for why).
  const repository = await getActiveRepository();
  if (repository.descriptor.type === "blueprint-demo" || repository.descriptor.type === "simulation") {
    return (
      <AppShell>
        <DemoDashboard repository={repository} />
      </AppShell>
    );
  }

  const today = getOperationalClock("legacy").today();
  const unitBuildings = getEnrichedUnitBuildings();
  const housingIssues = getHousingIssues();
  const housingTasks = getHousingTasks();
  const checkoutReadiness = getCheckoutReadinessSignal();
  const allUnits = unitBuildings.flatMap((building) => getEnrichedBuildingUnits(building));
  const totalBuildings = unitBuildings.length;
  const totalPhysicalUnits = unitBuildings.reduce(
    (total, building) => total + building.totalUnits,
    0,
  );
  const totalStandardLabels = unitBuildings.reduce(
    (total, building) => total + building.standardLabelCount,
    0,
  );
  const totalCommonSpaces = unitBuildings.reduce(
    (total, building) => total + building.commonSpaceCount,
    0,
  );
  const totalSharedLinks = unitBuildings.reduce(
    (total, building) => total + building.sharedRelationshipCount,
    0,
  );
  const readinessSummary = getBuildingReadinessSummary(allUnits);
  const readyUnits = readinessSummary.statusCounts.Ready;
  const provisionalUnits = readinessSummary.statusCounts["Provisionally Ready"];
  const inProgressUnits =
    readinessSummary.statusCounts["Not Inspected"] +
    readinessSummary.statusCounts["Reinspection Required"];
  const blockedUnits = readinessSummary.statusCounts["Needs Work"];
  const readyOrProvisional = readyUnits + provisionalUnits;
  const readinessPercent = Math.round(
    (readyOrProvisional / totalPhysicalUnits) * 100,
  );
  const openIssues = housingIssues.filter((issue) => issue.status !== "Resolved");
  const activeTasks = housingTasks.filter((task) => task.status !== "Completed");
  const urgentIssues = openIssues.filter((issue) => issue.priority === "Urgent");
  const overdueIssues = openIssues.filter(
    (issue) => getDateValue(issue.dueDate) < getDateValue(today),
  );
  const blockerIssues = openIssues.filter((issue) => issue.moveInBlocker);
  const highPriorityTasks = activeTasks.filter(
    (task) => task.priority === "Urgent" || task.priority === "High",
  );
  const tasksDueSoon = activeTasks
    .filter((task) => task.dueDate <= today)
    .sort((firstTask, secondTask) => {
      const dateDiff =
        getDateValue(firstTask.dueDate) - getDateValue(secondTask.dueDate);

      if (dateDiff !== 0) return dateDiff;

      return firstTask.dueTime.localeCompare(secondTask.dueTime);
    });
  const inspectionsToStart = readinessSummary.statusCounts["Not Inspected"];
  const readinessBoard = getBuildingReadinessBoard();
  const buildingRisk = [...readinessBoard]
    .sort((firstBuilding, secondBuilding) => {
      if (secondBuilding.riskScore !== firstBuilding.riskScore) {
        return secondBuilding.riskScore - firstBuilding.riskScore;
      }

      return secondBuilding.summary.blockerCount - firstBuilding.summary.blockerCount;
    })
    .slice(0, 5);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <CommandPanel
          eyebrow="University Housing Operations"
          title="HousingOps Command Center"
          description="Live mock command view for readiness, blockers, verified inventory, issue follow-up, and daily task coordination."
          badges={
            <>
              <VerifiedInventoryBadge />
              <DemoDataBadge />
            </>
          }
          ringValue={readinessPercent}
          ringSublabel="Ready or provisional"
          ringTone={readinessPercent >= 70 ? "cyan" : readinessPercent >= 40 ? "amber" : "red"}
          stats={[
            { label: "Buildings", value: numberFormatter.format(totalBuildings), tone: "slate" },
            {
              label: "Units / Rooms",
              value: numberFormatter.format(totalPhysicalUnits),
              tone: "slate",
            },
            {
              label: "Open Issues",
              value: numberFormatter.format(openIssues.length),
              tone: openIssues.length > 0 ? "amber" : "emerald",
            },
            {
              label: "Active Tasks",
              value: numberFormatter.format(activeTasks.length),
              tone: "cyan",
            },
          ]}
          actions={
            <>
              <QuickActionLink
                href="/inspections/new"
                className="block rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                New inspection
              </QuickActionLink>
              <QuickActionLink
                href="/issues/new"
                className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Log issue
              </QuickActionLink>
              <QuickActionLink
                href="/tasks/new"
                className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Create task
              </QuickActionLink>
              <QuickActionLink
                href="/units"
                className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                View inventory
              </QuickActionLink>
              <QuickActionLink
                href="/administration"
                className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Review audit
              </QuickActionLink>
              <QuickActionLink
                href="/daily-summary"
                className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Daily summary
              </QuickActionLink>
            </>
          }
        />

        <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-6">
          {[
            {
              label: "Buildings",
              value: numberFormatter.format(totalBuildings),
              helper: "Verified housing structures",
              icon: <Building2 size={18} />,
              tone: "slate" as const,
            },
            {
              label: "Physical Units/Rooms",
              value: numberFormatter.format(totalPhysicalUnits),
              helper: "Operational inventory scope",
              icon: <Layers size={18} />,
              tone: "slate" as const,
            },
            {
              label: "Ready Units/Rooms",
              value: numberFormatter.format(readyOrProvisional),
              helper: `${numberFormatter.format(provisionalUnits)} provisional`,
              icon: <ShieldCheck size={18} />,
              tone: "emerald" as const,
            },
            {
              label: "Blocked Units/Rooms",
              value: numberFormatter.format(blockedUnits),
              helper: "Needs work before ready",
              icon: <TriangleAlert size={18} />,
              tone: "amber" as const,
            },
            {
              label: "Open Issues",
              value: numberFormatter.format(openIssues.length),
              helper: `${numberFormatter.format(blockerIssues.length)} blockers`,
              icon: <Flame size={18} />,
              tone: "red" as const,
            },
            {
              label: "Active Tasks",
              value: numberFormatter.format(activeTasks.length),
              helper: `${numberFormatter.format(highPriorityTasks.length)} high priority`,
              icon: <ListTodo size={18} />,
              tone: "cyan" as const,
            },
          ].map((card, index) => (
            <MotionMetricCard
              key={card.label}
              title={card.label}
              value={card.value}
              subtitle={card.helper}
              icon={card.icon}
              tone={card.tone}
              delay={index * 0.04}
            />
          ))}
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
          <MotionSection
            padding="p-6"
            eyebrow="Readiness Command"
            title={`${readinessPercent}% ready or provisional`}
            actions={
              <Link
                href="/units"
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                Open Units
              </Link>
            }
          >
            <p className="-mt-4 mb-2 text-sm text-slate-500">
              Verified inventory with deterministic mock readiness overlay
            </p>

            <div className="mt-6 flex h-4 overflow-hidden rounded-full bg-slate-800">
              {(
                [
                  "Ready",
                  "Provisionally Ready",
                  "Needs Work",
                  "Reinspection Required",
                  "Not Inspected",
                ] as UnitReadinessStatus[]
              ).map((status) => {
                const count = readinessSummary.statusCounts[status];
                const width = (count / totalPhysicalUnits) * 100;

                return (
                  <div
                    key={status}
                    className={readinessStatusStyles[status]}
                    style={{ width: `${width}%` }}
                    title={`${status}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Ready</p>
                <p className="mt-2 text-2xl font-semibold text-cyan-300">
                  {numberFormatter.format(readyUnits)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">In Progress</p>
                <p className="mt-2 text-2xl font-semibold text-sky-300">
                  {numberFormatter.format(inProgressUnits)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Blocked</p>
                <p className="mt-2 text-2xl font-semibold text-amber-300">
                  {numberFormatter.format(blockedUnits)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Provisional</p>
                <p className="mt-2 text-2xl font-semibold text-emerald-300">
                  {numberFormatter.format(provisionalUnits)}
                </p>
              </div>
            </div>

            <div className="mt-7 space-y-5">
              <ReadinessBar
                name="Harborview Residence Halls"
                value={getReadinessPercentForArea(unitBuildings, "Harborview Residence Halls")}
              />
              <ReadinessBar
                name="Harborview Apartments"
                value={getReadinessPercentForArea(unitBuildings, "Harborview Apartments")}
              />
              <ReadinessBar
                name="Crestline Village"
                value={getReadinessPercentForArea(unitBuildings, "Crestline Village")}
              />
              {checkoutReadiness.total > 0 ? (
                <ReadinessBar name="Checkout Readiness" value={checkoutReadiness.percentComplete} />
              ) : null}
            </div>
          </MotionSection>

          <MotionSection
            padding="p-6"
            delay={0.08}
            eyebrow="Inventory Verification"
            title="Confirmed structural baseline"
            actions={<VerifiedInventoryBadge />}
          >
            <div className="mt-1 grid gap-3">
              <MetricCard
                title="Buildings"
                value={numberFormatter.format(totalBuildings)}
                subtitle={`${numberFormatter.format(totalBuildings)} confirmed structures`}
              />
              <MetricCard
                title="Physical units/rooms"
                value={numberFormatter.format(totalPhysicalUnits)}
                subtitle={`${numberFormatter.format(totalPhysicalUnits)} confirmed structural records`}
              />
              <MetricCard
                title="Standard labels"
                value={numberFormatter.format(totalStandardLabels)}
                subtitle={`${numberFormatter.format(totalStandardLabels)} confirmed structural records`}
              />
              <MetricCard
                title="Common/shared structure"
                value={numberFormatter.format(totalCommonSpaces + totalSharedLinks)}
                subtitle={`${numberFormatter.format(totalCommonSpaces)} common / ${numberFormatter.format(totalSharedLinks)} shared links`}
              />
            </div>

            <Link
              href="/administration"
              className="mt-5 block rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
            >
              Review Administration audit
            </Link>
          </MotionSection>
        </section>

        <section className="mt-8">
          <MotionSection
            padding="p-6"
            eyebrow="Graphical Command Board"
            title="Operations map"
            helper="Grouped by housing area — not a per-unit render, so it stays fast on mobile."
            actions={
              <Link
                href="/readiness-map"
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                Open full readiness map
              </Link>
            }
          >
            <ReadinessLegend className="mb-4" />
            <AreaReadinessBoard entries={readinessBoard} compact />
          </MotionSection>
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_1fr]">
          <MotionSection
            padding="p-6"
            eyebrow="Risk and Blockers"
            title="Buildings needing attention"
            actions={
              <>
                <Link
                  href="/issues"
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                >
                  Issues
                </Link>
                <Link
                  href="/tasks"
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                >
                  Tasks
                </Link>
              </>
            }
          >
            <p className="-mt-2 mb-4 text-sm text-slate-500">
              Risk score = (blockers x3) + open issues + not-inspected units — higher means more urgent.
            </p>
            <div className="mt-1 space-y-3">
              {buildingRisk.map(({ building, summary, riskScore }) => (
                <Link
                  key={building.id}
                  href={`/units/${building.id}`}
                  className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-semibold text-slate-100">
                        {building.name}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {building.location} / {building.housingArea}
                      </p>
                    </div>
                    <RiskBadge score={riskScore} />
                  </div>
                  <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                    <span className="text-slate-400">
                      {numberFormatter.format(summary.blockerCount)} blockers
                    </span>
                    <span className="text-slate-400">
                      {numberFormatter.format(summary.openIssueCount)} open issues
                    </span>
                    <span className="text-slate-400">
                      {numberFormatter.format(summary.statusCounts["Not Inspected"])} not inspected
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </MotionSection>

          <MotionSection
            padding="p-6"
            delay={0.08}
            eyebrow="Issue and Task Pressure"
            title="Urgent operational queue"
          >
            <div className="mt-1 grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-100">
                    Urgent or overdue issues
                  </h3>
                  <span className="text-sm text-slate-500">
                    {numberFormatter.format(urgentIssues.length + overdueIssues.length)}
                  </span>
                </div>
                <div className="space-y-3">
                  {[...urgentIssues, ...overdueIssues].slice(0, 4).map((issue) => (
                    <Link
                      key={issue.id}
                      href={`/issues/${issue.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-100">
                          {issue.title}
                        </p>
                        <StatusPill tone={getPriorityTone(issue.priority)}>
                          {issue.priority}
                        </StatusPill>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {issue.buildingName} / {issue.unitIdentifier}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-100">
                    High-priority tasks
                  </h3>
                  <span className="text-sm text-slate-500">
                    {numberFormatter.format(highPriorityTasks.length)}
                  </span>
                </div>
                <div className="space-y-3">
                  {highPriorityTasks.slice(0, 4).map((task) => (
                    <Link
                      key={task.id}
                      href={`/tasks/${task.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-100">
                          {task.title}
                        </p>
                        <StatusPill tone={getPriorityTone(task.priority)}>
                          {task.priority}
                        </StatusPill>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {task.buildingName} / Due {task.dueDate}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </MotionSection>
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_1fr]">
          <MotionSection
            padding="p-6"
            eyebrow="Today's Operations"
            title="Morning coordination queue"
            actions={
              <>
                <QuickActionLink
                  href="/inspections/new"
                  className="block rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  New inspection
                </QuickActionLink>
                <QuickActionLink
                  href="/issues/new"
                  className="block rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Log issue
                </QuickActionLink>
                <QuickActionLink
                  href="/tasks/new"
                  className="block rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Create task
                </QuickActionLink>
              </>
            }
          >
            <div className="mt-1 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Inspections to start</p>
                <p className="mt-2 text-2xl font-semibold text-slate-100">
                  {numberFormatter.format(inspectionsToStart)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Tasks due soon</p>
                <p className="mt-2 text-2xl font-semibold text-slate-100">
                  {numberFormatter.format(tasksDueSoon.length)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm text-slate-500">Issues needing attention</p>
                <p className="mt-2 text-2xl font-semibold text-slate-100">
                  {numberFormatter.format(urgentIssues.length + blockerIssues.length)}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {tasksDueSoon.slice(0, 5).map((task) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="flex flex-col gap-1 rounded-xl border border-slate-800 bg-slate-950 p-4 hover:border-cyan-500/30"
                >
                  <span className="text-sm font-semibold text-slate-100">
                    {task.title}
                  </span>
                  <span className="text-xs text-slate-500">
                    {task.assignedTeam} / {task.dueDate} {task.dueTime}
                  </span>
                </Link>
              ))}
            </div>
          </MotionSection>

          <MotionSection
            padding="p-6"
            delay={0.08}
            eyebrow="Live Activity"
            title="Recent operational signals"
          >
            <div className="mt-1 space-y-5">
              <ActivityItem
                title="Inspection queue ready"
                description={`${numberFormatter.format(inspectionsToStart)} units/rooms still need a first pass`}
                time="4 minutes ago"
              />

              <ActivityItem
                title="Issue pressure updated"
                description={`${numberFormatter.format(urgentIssues.length)} urgent issues / ${numberFormatter.format(blockerIssues.length)} blockers`}
                time="12 minutes ago"
              />

              <ActivityItem
                title="Task queue refreshed"
                description={`${numberFormatter.format(activeTasks.length)} active tasks / ${numberFormatter.format(highPriorityTasks.length)} high priority`}
                time="28 minutes ago"
              />

              <ActivityItem
                title="Inventory baseline confirmed"
                description={`${numberFormatter.format(totalBuildings)} buildings / ${numberFormatter.format(totalPhysicalUnits)} physical units and rooms`}
                time="42 minutes ago"
              />
            </div>
          </MotionSection>
        </section>
      </div>
    </AppShell>
  );
}
