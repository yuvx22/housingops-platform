import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import AreaReadinessBoard from "@/components/readiness/AreaReadinessBoard";
import ReadinessLegend from "@/components/readiness/ReadinessLegend";
import VisualRiskPanel from "@/components/readiness/VisualRiskPanel";
import ReportExportLinks from "@/components/shared/ReportExportLinks";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getPriorityTone } from "@/components/ui/StatusPill";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getDailyReadinessSummary } from "@/lib/reports/daily-summary";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

const numberFormatter = new Intl.NumberFormat("en-US");

export default async function DailySummaryPage() {
  // This report aggregates issues and tasks (Section 13) alongside
  // readiness -- neither is demo-scoped, so the whole report stays
  // Bayview-only rather than half-showing a report with two of its three
  // inputs silently zeroed out.
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.issues) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Daily Readiness Summary" />
      </AppShell>
    );
  }

  const summary = getDailyReadinessSummary();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link href="/" className="font-medium text-cyan-400 hover:text-cyan-300">
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Daily Readiness Summary</span>
        </div>

        <PageHeader
          eyebrow="End-of-Day Artifact"
          title="Daily Readiness Summary"
          description={`Aggregated view of today's (${summary.date}) inspections, issues, and tasks — the same data as the Dashboard, reframed for leadership review or a shift handoff.`}
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <ReportExportLinks label="Export this summary:" pdfHref="/api/reports/daily-summary" />
        </GlassCard>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Portfolio readiness</p>
            <p className="mt-2 text-2xl font-semibold text-cyan-300">{summary.readinessPercent}%</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Open issues</p>
            <p className="mt-2 text-2xl font-semibold text-amber-300">
              {numberFormatter.format(summary.openIssueCount)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Active tasks</p>
            <p className="mt-2 text-2xl font-semibold text-slate-100">
              {numberFormatter.format(summary.activeTaskCount)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Overdue issues</p>
            <p className="mt-2 text-2xl font-semibold text-red-300">
              {numberFormatter.format(summary.overdueIssueCount)}
            </p>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <MotionSection padding="p-6" eyebrow="Inspections" title="Today's inspections">
            <p className="text-sm text-slate-400">
              {summary.inspectionsScheduledToday.length} scheduled ·{" "}
              {summary.inspectionsCompletedToday.length} completed
            </p>
          </MotionSection>

          <MotionSection padding="p-6" delay={0.06} eyebrow="Tasks" title={`Due today (${summary.tasksDueToday.length})`}>
            <div className="space-y-2">
              {summary.tasksDueToday.length === 0 ? (
                <p className="text-sm text-slate-500">No tasks due today.</p>
              ) : (
                summary.tasksDueToday.map((task) => (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm hover:border-cyan-500/30"
                  >
                    <span className="text-slate-200">{task.title}</span>
                    <StatusPill tone={getPriorityTone(task.priority)}>{task.priority}</StatusPill>
                  </Link>
                ))
              )}
            </div>
          </MotionSection>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <MotionSection padding="p-6" eyebrow="Issues" title={`Urgent open issues (${summary.urgentIssues.length})`}>
            <div className="space-y-2">
              {summary.urgentIssues.length === 0 ? (
                <p className="text-sm text-slate-500">No urgent issues open.</p>
              ) : (
                summary.urgentIssues.map((issue) => (
                  <Link
                    key={issue.id}
                    href={`/issues/${issue.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm hover:border-cyan-500/30"
                  >
                    <span className="text-slate-200">{issue.title}</span>
                    <span className="text-xs text-slate-500">Due {issue.dueDate}</span>
                  </Link>
                ))
              )}
            </div>
          </MotionSection>

          <MotionSection padding="p-6" delay={0.06} eyebrow="Risk" title="Top-risk buildings">
            <div className="space-y-2">
              {summary.topRiskBuildings.map((building) => (
                <Link
                  key={building.buildingId}
                  href={`/units/${building.buildingId}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm hover:border-cyan-500/30"
                >
                  <span className="text-slate-200">{building.buildingName}</span>
                  <span className="text-xs text-slate-500">
                    Risk {building.riskScore} · {building.blockerCount} blocker(s) · {building.openIssueCount} open
                  </span>
                </Link>
              ))}
            </div>
          </MotionSection>
        </div>

        <MotionSection
          padding="p-6"
          className="mt-6 print:break-inside-avoid"
          eyebrow="Readiness Map"
          title="Readiness by housing area"
        >
          <ReadinessLegend className="mb-4" />
          <AreaReadinessBoard entries={summary.readinessBoard} compact />
        </MotionSection>

        <MotionSection
          padding="p-6"
          delay={0.06}
          className="mt-6 print:break-inside-avoid"
          eyebrow="Risk Pressure"
          title="Building pressure breakdown"
          helper="Risk = (blockers x3) + open issues + not-inspected units"
        >
          <VisualRiskPanel entries={summary.readinessBoard} limit={5} />
        </MotionSection>
      </div>
    </AppShell>
  );
}
