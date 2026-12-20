import Link from "next/link";

import AppShell from "@/components/AppShell";
import AiSuggestionsPanel from "@/components/inspections/AiSuggestionsPanel";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EvidenceUploader from "@/components/shared/EvidenceUploader";
import ReportExportLinks from "@/components/shared/ReportExportLinks";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getInspectionItemStatusTone, getInspectionStatusTone } from "@/components/ui/StatusPill";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getInspectionDetailById } from "@/lib/queries/inspections";
import { getHousingIssues } from "@/lib/queries/issues";
import { getHousingTasks } from "@/lib/queries/tasks";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type InspectionPageProps = {
  params: Promise<{
    inspectionId: string;
  }>;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default async function InspectionPage({ params }: InspectionPageProps) {
  const repository = await getActiveRepository();
  if (repository.descriptor.type === "blueprint-demo") {
    return (
      <AppShell>
        <UnsupportedInDemo
          descriptor={repository.descriptor}
          moduleName="Inspection detail"
          reason="Inspections you run against this demo environment ARE saved and reflected in Units and Readiness -- this detail view just isn't wired to show them yet."
        />
      </AppShell>
    );
  }

  const { inspectionId } = await params;
  const inspection = getInspectionDetailById(inspectionId);

  if (!inspection) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <Link
            href="/inspections"
            className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
          >
            Back to Inspections
          </Link>

          <PageHeader
            eyebrow="Inspection Detail"
            title="Inspection not found"
            description="This inspection record is not available in the current mock inspection queue."
          />

          <EmptyState
            title="Return to the Inspections workspace"
            description="Use the inspection queue to choose an active mock inspection tied to verified housing inventory."
            actions={
              <Link
                href="/inspections"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View Inspections
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const failedItems = inspection.sections.flatMap((section) =>
    section.items.filter((item) => item.status === "Failed"),
  );
  const needsAttentionItems = inspection.sections.flatMap((section) =>
    section.items.filter((item) => item.status === "Needs Attention"),
  );
  const blockerItems = inspection.sections.flatMap((section) =>
    section.items.filter((item) => item.moveInBlocker),
  );
  const relatedIssues = getHousingIssues()
    .filter(
      (issue) =>
        issue.buildingId === inspection.buildingId &&
        issue.unitId === inspection.unitId,
    )
    .slice(0, 6);
  const relatedTasks = getHousingTasks()
    .filter(
      (task) =>
        (task.buildingId === inspection.buildingId &&
          task.unitId === inspection.unitId) ||
        relatedIssues.some((issue) => issue.id === task.relatedReference),
    )
    .slice(0, 6);

  const currentUser = await getCurrentUser();
  const canUseAiSuggestions = Boolean(getRolePermissions(currentUser?.roleKey)?.canCreateOperationalRecords);
  const isSubmitted = inspection.status === "Completed" || inspection.status === "Reinspection Required";

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/inspections"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Inspections
          </Link>
          <span className="text-slate-600">/</span>
          <Link
            href={`/units/${inspection.buildingId}/${inspection.unitId}`}
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            {inspection.unitIdentifier}
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{inspection.id}</span>
        </div>

        <PageHeader
          eyebrow={`${inspection.inspectionType} / ${inspection.location}`}
          title={`${inspection.unitIdentifier} inspection`}
          description="Review inspection status, item outcomes, failed findings, move-in blockers, and related follow-up work."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href={`/issues/new?buildingId=${inspection.buildingId}&unitId=${inspection.unitId}&sourceInspectionId=${inspection.id}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href={`/tasks/new?buildingId=${inspection.buildingId}&unitId=${inspection.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href={`/inspections/new?buildingId=${inspection.buildingId}&unitId=${inspection.unitId}&reinspectionOfId=${inspection.id}`}
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Start reinspection
            </QuickActionLink>
            <QuickActionLink
              href={`/units/${inspection.buildingId}/${inspection.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View unit / room
            </QuickActionLink>
          </div>

          <div className="mt-4 border-t border-slate-800 pt-4">
            <ReportExportLinks
              label="Inspection summary:"
              pdfHref={`/api/reports/inspection-summary?inspectionId=${inspection.id}`}
              csvHref={`/api/reports/inspection-summary?inspectionId=${inspection.id}&format=csv`}
            />
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-slate-400">
                {inspection.buildingName}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {inspection.unitIdentifier}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {inspection.housingArea} / {inspection.layoutType} / Updated{" "}
                {inspection.lastUpdated}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <StatusPill tone={getInspectionStatusTone(inspection.status)} dot>
                {inspection.status}
              </StatusPill>
              <StatusPill tone="neutral">{inspection.inspectorName}</StatusPill>
              <StatusPill tone="neutral">
                Scheduled {inspection.scheduledDate}
              </StatusPill>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Passed</p>
              <p className="mt-2 text-2xl font-semibold text-cyan-300">
                {numberFormatter.format(inspection.passCount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Needs work</p>
              <p className="mt-2 text-2xl font-semibold text-amber-300">
                {numberFormatter.format(inspection.needsAttentionCount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Failed</p>
              <p className="mt-2 text-2xl font-semibold text-red-300">
                {numberFormatter.format(inspection.failedItemCount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Not applicable</p>
              <p className="mt-2 text-2xl font-semibold text-slate-300">
                {numberFormatter.format(inspection.notApplicableCount)}
              </p>
            </div>
          </div>
        </MotionSection>

        <div className="grid gap-6">
          <MotionSection
            padding="p-6"
            eyebrow="Inspection Sections"
            title="Space-by-space outcomes"
            helper={`${numberFormatter.format(inspection.totalItemCount)} items`}
          >
            <div className="space-y-5">
              {inspection.sections.map((section) => (
                <article
                  key={section.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <h3 className="text-lg font-semibold text-slate-100">
                    {section.name}
                  </h3>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {section.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-100">
                            {item.label}
                          </p>
                          <StatusPill tone={getInspectionItemStatusTone(item.status)}>
                            {item.status}
                          </StatusPill>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          {item.notes}
                        </p>
                        {item.evidence.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.evidence.map((file) =>
                              file.mimeType?.startsWith("image/") ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  key={file.id}
                                  src={file.url ?? ""}
                                  alt={file.label}
                                  className="h-10 w-10 rounded border border-slate-700 object-cover"
                                />
                              ) : (
                                <a
                                  key={file.id}
                                  href={file.url ?? "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex h-10 items-center rounded border border-slate-700 px-2 text-xs text-cyan-400 hover:bg-slate-800"
                                >
                                  File
                                </a>
                              ),
                            )}
                          </div>
                        ) : null}
                        <div className="mt-2">
                          <EvidenceUploader
                            entityType="inspection_item"
                            entityId={item.id}
                            label="Attach photo"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </MotionSection>

          <section className="grid gap-6 xl:grid-cols-2">
            <MotionSection
              padding="p-6"
              eyebrow="Failed Findings"
              title="Items needing correction"
            >
              <div className="space-y-3">
                {failedItems.length > 0 ? (
                  failedItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold text-slate-100">
                          {item.spaceName} / {item.label}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {item.issueCategory || "Issue category pending"} /{" "}
                          {item.priority}
                        </p>
                      </div>
                      <Link
                        href={`/issues/new?buildingId=${inspection.buildingId}&unitId=${inspection.unitId}&sourceInspectionId=${inspection.id}&sourceInspectionItemId=${item.id}`}
                        className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                      >
                        Log issue
                      </Link>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    No failed items are attached to this inspection.
                  </p>
                )}
              </div>
            </MotionSection>

            <MotionSection
              padding="p-6"
              delay={0.06}
              eyebrow="Blocker Findings"
              title="Move-in blockers"
            >
              <div className="space-y-3">
                {blockerItems.length > 0 ? (
                  blockerItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
                    >
                      <p className="font-semibold text-amber-100">
                        {item.spaceName} / {item.label}
                      </p>
                      <p className="mt-1 text-sm text-amber-100/70">
                        Blocks move-in readiness until cleared.
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    No move-in blockers are attached to this mock inspection.
                  </p>
                )}
              </div>
            </MotionSection>
          </section>

          {isSubmitted ? (
            <AiSuggestionsPanel
              inspectionId={inspection.id}
              hasFindings={failedItems.length + needsAttentionItems.length > 0}
              canGenerate={canUseAiSuggestions}
            />
          ) : null}

          <section className="grid gap-6 xl:grid-cols-2">
            <MotionSection
              padding="p-6"
              eyebrow="Related Issues"
              title="Issue follow-up"
            >
              <div className="space-y-3">
                {relatedIssues.length > 0 ? (
                  relatedIssues.map((issue) => (
                    <Link
                      key={issue.id}
                      href={`/issues/${issue.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <p className="font-semibold text-slate-100">
                        {issue.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {issue.priority} / {issue.status}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    No related issues are currently linked to this unit.
                  </p>
                )}
              </div>
            </MotionSection>

            <MotionSection
              padding="p-6"
              delay={0.06}
              eyebrow="Related Tasks"
              title="Work coordination"
            >
              <div className="space-y-3">
                {relatedTasks.length > 0 ? (
                  relatedTasks.map((task) => (
                    <Link
                      key={task.id}
                      href={`/tasks/${task.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <p className="font-semibold text-slate-100">
                        {task.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {task.priority} / {task.status}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                    No related tasks are currently linked to this inspection.
                  </p>
                )}
              </div>
            </MotionSection>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
