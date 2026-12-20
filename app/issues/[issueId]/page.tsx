import Link from "next/link";

import AppShell from "@/components/AppShell";
import IssueActionBar from "@/components/issues/IssueActionBar";
import IssueDetailSection from "@/components/issues/IssueDetailSection";
import IssueLifecycleTimeline from "@/components/issues/IssueLifecycleTimeline";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EvidenceUploader from "@/components/shared/EvidenceUploader";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getIssueStatusTone, getPriorityTone } from "@/components/ui/StatusPill";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getIssueDetail } from "@/lib/queries/issues";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type IssuePageProps = {
  params: Promise<{
    issueId: string;
  }>;
};

export default async function IssuePage({ params }: IssuePageProps) {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.issues) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Issues" />
      </AppShell>
    );
  }

  const { issueId } = await params;
  const detailResult = await withOperationalContext((context) => getIssueDetail(issueId, context));
  const detail = detailResult && "error" in detailResult ? undefined : detailResult;

  if (!detail) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <Link
            href="/issues"
            className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
          >
            Back to Issues
          </Link>

          <PageHeader
            eyebrow="Issue Detail"
            title="Issue not found"
            description="This issue record is not available in the current mock issue queue."
          />

          <EmptyState
            title="Return to the Issues workspace"
            description="Use the issue queue to open an active mock issue and review its lifecycle, assignment, evidence, and readiness impact."
            actions={
              <Link
                href="/issues"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View Issues
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const { issue } = detail;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/issues"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Issues
          </Link>
          <span className="text-slate-600">/</span>
          <Link
            href={`/units/${issue.buildingId}/${issue.unitId}`}
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            {issue.unitIdentifier}
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{issue.id}</span>
        </div>

        <PageHeader
          eyebrow={`${issue.category} / ${issue.location}`}
          title={issue.title}
          description="Review issue ownership, lifecycle status, evidence placeholders, work progress, and readiness impact."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href={`/tasks/new?buildingId=${issue.buildingId}&unitId=${issue.unitId}&issueId=${issue.id}`}
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Create linked task
            </QuickActionLink>
            <QuickActionLink
              href={`/units/${issue.buildingId}/${issue.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View unit / room
            </QuickActionLink>
            <QuickActionLink
              href={`/issues/new?buildingId=${issue.buildingId}&unitId=${issue.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log another issue
            </QuickActionLink>
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-slate-400">
                Issue Record
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {issue.location} / {issue.buildingName} / {issue.unitIdentifier}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {issue.roomOrSpace} / Created {issue.createdDate} / Due{" "}
                {issue.dueDate}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <StatusPill tone={getPriorityTone(issue.priority)}>
                {issue.priority}
              </StatusPill>
              <StatusPill tone={getIssueStatusTone(issue.status)} dot>
                {issue.status}
              </StatusPill>
              <StatusPill tone={issue.moveInBlocker ? "red" : "neutral"}>
                {issue.moveInBlocker ? "Move-in blocker" : "Not blocking"}
              </StatusPill>
              <StatusPill tone={detail.overdue ? "amber" : "cyan"}>
                {detail.overdue ? "Overdue" : "On schedule"}
              </StatusPill>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Assigned team</p>
              <p className="mt-2 font-semibold text-slate-100">
                {issue.assignedTeam}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Category</p>
              <p className="mt-2 font-semibold text-slate-100">
                {issue.category}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Building</p>
              <p className="mt-2 font-semibold text-slate-100">
                {issue.buildingName}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Unit and space</p>
              <p className="mt-2 font-semibold text-slate-100">
                {issue.unitIdentifier} / {issue.roomOrSpace}
              </p>
            </div>
          </div>
        </MotionSection>

        <IssueActionBar issueId={issue.id} />

        <div className="grid gap-6">
          <IssueDetailSection eyebrow="Summary" title="Issue description">
            <p className="max-w-4xl text-sm leading-6 text-slate-400">
              {detail.description}
            </p>
          </IssueDetailSection>

          <IssueDetailSection
            eyebrow="Evidence"
            title="Photos and evidence"
            helper={`${detail.evidence.length} file(s)`}
          >
            <div className="mb-4">
              <EvidenceUploader entityType="issue" entityId={issue.id} label="Upload photo/evidence" />
            </div>

            {detail.evidence.length === 0 ? (
              <p className="text-sm text-slate-500">No evidence uploaded yet.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {detail.evidence.map((evidence) => (
                  <article
                    key={evidence.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    {evidence.mimeType?.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={evidence.url ?? ""}
                        alt={evidence.label}
                        className="h-32 w-full rounded-lg border border-slate-800 object-cover"
                      />
                    ) : (
                      <a
                        href={evidence.url ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-900 text-sm font-medium text-cyan-400 hover:bg-slate-800"
                      >
                        Open file
                      </a>
                    )}
                    <h3 className="mt-4 truncate font-semibold text-slate-100">
                      {evidence.label}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      {evidence.description}
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                      Uploaded {evidence.capturedAt}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </IssueDetailSection>

          <section className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
            <IssueDetailSection
              eyebrow="Ownership"
              title="Assignment and ownership"
            >
              <div className="grid gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Current owner</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {issue.assignedTeam}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Readiness impact</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {issue.moveInBlocker
                      ? "Blocks move-in readiness"
                      : "Tracked as non-blocking"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Due date</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {issue.dueDate}
                  </p>
                </div>
              </div>
            </IssueDetailSection>

            <IssueDetailSection eyebrow="Lifecycle" title="Work timeline">
              <IssueLifecycleTimeline steps={detail.timeline} />
            </IssueDetailSection>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <IssueDetailSection
              eyebrow="Source"
              title="Inspection source"
              helper={detail.inspectionSource.inspectionId ? "Linked to inspection" : undefined}
            >
              <div className="grid gap-3">
                {detail.inspectionSource.inspectionId ? (
                  <Link
                    href={`/inspections/${detail.inspectionSource.inspectionId}`}
                    className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    View source inspection →
                  </Link>
                ) : null}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Inspection type</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {detail.inspectionSource.inspectionType}
                  </p>
                </div>
                {detail.inspectionSource.findingLabel ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-sm text-slate-500">Source finding</p>
                    <p className="mt-2 font-semibold text-slate-100">
                      {detail.inspectionSource.sourceSpace} — {detail.inspectionSource.findingLabel}
                    </p>
                  </div>
                ) : null}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Inspected by</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {detail.inspectionSource.inspectedBy}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Inspection date</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {detail.inspectionSource.inspectionDate}
                  </p>
                </div>
              </div>
            </IssueDetailSection>

            <IssueDetailSection
              eyebrow="Reinspection"
              title="Reinspection history"
            >
              <div className="space-y-3">
                {detail.reinspectionHistory.map((record) => (
                  <article
                    key={record.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-100">
                          {record.result}
                        </p>
                        <p className="mt-1 text-sm leading-6 text-slate-500">
                          {record.notes}
                        </p>
                      </div>
                      <p className="text-sm font-medium text-cyan-300">
                        {record.date}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </IssueDetailSection>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <IssueDetailSection
              eyebrow="Related Work"
              title="Related tasks"
              helper={`${detail.relatedTasks.length} tasks`}
            >
              <div className="space-y-3">
                {detail.relatedTasks.map((task) => (
                  <article
                    key={task.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-100">
                          {task.title}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {task.owner}
                        </p>
                      </div>
                      <div className="text-sm sm:text-right">
                        <p className="font-medium text-slate-200">
                          {task.status}
                        </p>
                        <p className="mt-1 text-slate-500">
                          Due {task.dueDate}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </IssueDetailSection>

            <IssueDetailSection eyebrow="Activity" title="Recent activity">
              <div className="space-y-3">
                {detail.recentActivity.map((activity) => (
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
            </IssueDetailSection>
          </section>

          <IssueDetailSection eyebrow="Closeout" title="Resolution notes">
            <p className="max-w-4xl text-sm leading-6 text-slate-400">
              {detail.resolutionNotes}
            </p>
          </IssueDetailSection>
        </div>
      </div>
    </AppShell>
  );
}
