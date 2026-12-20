import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import TaskActionBar from "@/components/tasks/TaskActionBar";
import TaskDetailSection from "@/components/tasks/TaskDetailSection";
import TaskTimeline from "@/components/tasks/TaskTimeline";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getPriorityTone, getTaskStatusTone } from "@/components/ui/StatusPill";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getIssueById } from "@/lib/queries/issues";
import { getTaskDetail } from "@/lib/queries/tasks";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type TaskPageProps = {
  params: Promise<{
    taskId: string;
  }>;
};

export default async function TaskPage({ params }: TaskPageProps) {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.tasks) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Tasks" />
      </AppShell>
    );
  }

  const { taskId } = await params;
  const pageDataResult = await withOperationalContext((context) => {
    const detail = getTaskDetail(taskId, context);
    const linkedIssue = detail?.task.relatedReference ? getIssueById(detail.task.relatedReference, context) : undefined;
    return { detail, linkedIssue };
  });
  const detail = "error" in pageDataResult ? null : pageDataResult.detail;
  const linkedIssue = "error" in pageDataResult ? undefined : pageDataResult.linkedIssue;

  if (!detail) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <Link
            href="/tasks"
            className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
          >
            Back to Tasks
          </Link>

          <PageHeader
            eyebrow="Task Detail"
            title="Task not found"
            description="This task record is not available in the current mock task queue."
          />

          <EmptyState
            title="Return to the Tasks workspace"
            description="Use the task queue to open an active mock task and review its assignment, timeline, checklist, and completion requirements."
            actions={
              <Link
                href="/tasks"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View Tasks
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const { task } = detail;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/tasks"
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            Tasks
          </Link>
          <span className="text-slate-600">/</span>
          {task.buildingId && task.unitId ? (
            <>
              <Link
                href={`/units/${task.buildingId}/${task.unitId}`}
                className="font-medium text-cyan-400 hover:text-cyan-300"
              >
                {task.unitIdentifier ?? task.buildingName}
              </Link>
              <span className="text-slate-600">/</span>
            </>
          ) : null}
          <span className="text-slate-400">{task.id}</span>
        </div>

        <PageHeader
          eyebrow={`${task.taskType} / ${task.location}`}
          title={task.title}
          description="Review task ownership, location context, related work, checklist status, timeline, and completion requirements."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            {linkedIssue ? (
              <QuickActionLink
                href={`/issues/${linkedIssue.id}`}
                className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                View linked issue
              </QuickActionLink>
            ) : null}
            {task.buildingId && task.unitId ? (
              <QuickActionLink
                href={`/units/${task.buildingId}/${task.unitId}`}
                className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                View unit / room
              </QuickActionLink>
            ) : null}
            <QuickActionLink
              href={`/tasks/new${task.buildingId && task.unitId ? `?buildingId=${task.buildingId}&unitId=${task.unitId}` : ""}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create related task
            </QuickActionLink>
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-slate-400">Task Record</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {task.location} / {task.buildingName}
                {task.unitIdentifier ? ` / ${task.unitIdentifier}` : ""}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Due {task.dueDate} at {task.dueTime} / Related{" "}
                {task.relatedReference ?? "None"}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <StatusPill tone={getPriorityTone(task.priority)}>
                {task.priority}
              </StatusPill>
              <StatusPill tone={getTaskStatusTone(task.status)} dot>
                {task.status}
              </StatusPill>
              <StatusPill tone={detail.overdue ? "red" : "cyan"}>
                {detail.overdue ? "Overdue" : "On schedule"}
              </StatusPill>
              <StatusPill tone={detail.blocked ? "amber" : "neutral"}>
                {detail.blocked ? "Blocked attention" : "Not blocked"}
              </StatusPill>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Assigned staff</p>
              <p className="mt-2 font-semibold text-slate-100">
                {task.assignedStaff}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Assigned team</p>
              <p className="mt-2 font-semibold text-slate-100">
                {task.assignedTeam}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Task type</p>
              <p className="mt-2 font-semibold text-slate-100">
                {task.taskType}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Reference</p>
              <p className="mt-2 font-semibold text-slate-100">
                {task.relatedReference ?? "None"}
              </p>
            </div>
          </div>
        </MotionSection>

        <TaskActionBar taskId={task.id} />

        <div className="grid gap-6">
          <TaskDetailSection eyebrow="Instructions" title="Task instructions">
            <p className="max-w-4xl text-sm leading-6 text-slate-400">
              {detail.instructions}
            </p>
          </TaskDetailSection>

          <section className="grid gap-6 xl:grid-cols-2">
            <TaskDetailSection
              eyebrow="Access"
              title="Location and access details"
            >
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Location</p>
                  <p className="mt-2 font-semibold text-slate-100">
                    {task.location} / {task.buildingName}
                    {task.unitIdentifier ? ` / ${task.unitIdentifier}` : ""}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Access notes</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {detail.accessDetails}
                  </p>
                </div>
              </div>
            </TaskDetailSection>

            <TaskDetailSection
              eyebrow="Context"
              title={detail.typeContext.label}
            >
              <div className="space-y-3">
                {detail.typeContext.details.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <p className="text-sm text-slate-500">{item.label}</p>
                    <p className="mt-2 font-semibold text-slate-100">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </TaskDetailSection>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
            <TaskDetailSection
              eyebrow="Linked Work"
              title="Linked issue or inspection"
              helper={task.relatedReference ?? "No reference"}
            >
              <p className="text-sm leading-6 text-slate-400">
                {detail.linkedReferenceDescription}
              </p>
            </TaskDetailSection>

            <TaskDetailSection
              eyebrow="Progress"
              title="Work timeline"
            >
              <TaskTimeline steps={detail.timeline} />
            </TaskDetailSection>
          </section>

          <TaskDetailSection
            eyebrow="Readiness Controls"
            title="Checklist"
          >
            <div className="grid gap-3 md:grid-cols-2">
              {detail.checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <div>
                    <p className="font-medium text-slate-100">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.required ? "Required" : "Optional"}
                    </p>
                  </div>
                  <StatusPill tone={item.complete ? "cyan" : "amber"}>
                    {item.complete ? "Complete" : "Open"}
                  </StatusPill>
                </div>
              ))}
            </div>
          </TaskDetailSection>

          <section className="grid gap-6 xl:grid-cols-2">
            <TaskDetailSection
              eyebrow="Ownership"
              title="Assignment history"
            >
              <div className="space-y-3">
                {detail.assignmentHistory.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-100">
                          {item.actor}
                        </p>
                        <p className="mt-1 text-sm leading-6 text-slate-500">
                          {item.description}
                        </p>
                      </div>
                      <p className="text-sm font-medium text-cyan-300">
                        {item.date}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </TaskDetailSection>

            <TaskDetailSection eyebrow="Notes" title="Notes">
              <div className="space-y-3">
                {detail.notes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <p className="font-semibold text-slate-100">
                        {note.author}
                      </p>
                      <p className="text-sm text-slate-500">{note.date}</p>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {note.body}
                    </p>
                  </article>
                ))}
              </div>
            </TaskDetailSection>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <TaskDetailSection eyebrow="Activity" title="Recent activity">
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
            </TaskDetailSection>

            <TaskDetailSection
              eyebrow="Closeout"
              title="Completion requirements"
            >
              <div className="space-y-3">
                {detail.completionRequirements.map((requirement) => (
                  <div
                    key={requirement}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-300"
                  >
                    {requirement}
                  </div>
                ))}
              </div>
            </TaskDetailSection>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
