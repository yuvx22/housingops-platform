import Link from "next/link";

import AppShell from "@/components/AppShell";
import CheckoutActionBar from "@/components/checkout/CheckoutActionBar";
import CheckoutDetailSection from "@/components/checkout/CheckoutDetailSection";
import CheckoutLifecycleTimeline from "@/components/checkout/CheckoutLifecycleTimeline";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, {
  getCheckoutHandoffStatusTone,
  getCheckoutKeyStatusTone,
  getCheckoutStatusTone,
  getCheckoutReviewStatusTone,
} from "@/components/ui/StatusPill";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getCheckoutDetail } from "@/lib/queries/checkout";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type CheckoutPageProps = {
  params: Promise<{
    checkoutId: string;
  }>;
};

export default async function CheckoutDetailPage({ params }: CheckoutPageProps) {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.checkout) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Checkout" />
      </AppShell>
    );
  }

  const { checkoutId } = await params;
  const detailResult = await withOperationalContext((context) => getCheckoutDetail(checkoutId, context));
  const detail = detailResult && "error" in detailResult ? undefined : detailResult;

  if (!detail) {
    return (
      <AppShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <Link href="/checkout" className="text-sm font-medium text-cyan-400 hover:text-cyan-300">
            Back to Checkout
          </Link>

          <PageHeader
            eyebrow="Checkout Detail"
            title="Checkout record not found"
            description="This checkout record is not available in the current checkout queue."
          />

          <EmptyState
            title="Return to the Checkout workspace"
            description="Use the checkout queue to open an active checkout record and review its lifecycle, findings, and inspection handoff status."
            actions={
              <Link
                href="/checkout"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                View Checkout
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const { checkout } = detail;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/checkout" className="font-medium text-cyan-400 hover:text-cyan-300">
            Checkout
          </Link>
          <span className="text-slate-600">/</span>
          <Link
            href={`/units/${checkout.buildingId}/${checkout.unitId}`}
            className="font-medium text-cyan-400 hover:text-cyan-300"
          >
            {checkout.unitIdentifier}
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{checkout.id}</span>
        </div>

        <PageHeader
          eyebrow={`${checkout.location} / ${checkout.buildingName}`}
          title={`${checkout.unitIdentifier} checkout`}
          description="Review checkout status, RA review, key/access return, condition findings, and inspection handoff."
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href={`/inspections/new?buildingId=${checkout.buildingId}&unitId=${checkout.unitId}`}
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Start inspection
            </QuickActionLink>
            <QuickActionLink
              href={`/issues/new?buildingId=${checkout.buildingId}&unitId=${checkout.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
            <QuickActionLink
              href={`/tasks/new?buildingId=${checkout.buildingId}&unitId=${checkout.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href={`/units/${checkout.buildingId}/${checkout.unitId}`}
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View unit / room
            </QuickActionLink>
          </div>
        </GlassCard>

        <MotionSection padding="p-6" className="mb-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-medium text-slate-400">Checkout Record</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {checkout.location} / {checkout.buildingName} / {checkout.unitIdentifier}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {checkout.roomOrSpace} / Checkout date {checkout.checkoutDate}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:justify-end">
              <StatusPill tone={getCheckoutStatusTone(checkout.status)} dot>
                {checkout.status}
              </StatusPill>
              <StatusPill tone={getCheckoutReviewStatusTone(checkout.raReviewStatus)}>
                {checkout.raReviewStatus}
              </StatusPill>
              <StatusPill tone={getCheckoutKeyStatusTone(checkout.keyStatus)}>{checkout.keyStatus}</StatusPill>
              <StatusPill tone={getCheckoutHandoffStatusTone(checkout.inspectionHandoffStatus)}>
                {checkout.inspectionHandoffStatus}
              </StatusPill>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Trash present</p>
              <p className="mt-2 font-semibold text-slate-100">{checkout.trashPresent ? "Yes" : "No"}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Damage noted</p>
              <p className="mt-2 font-semibold text-slate-100">{checkout.damageNoted ? "Yes" : "No"}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Furniture concern</p>
              <p className="mt-2 font-semibold text-slate-100">{checkout.furnitureConcern ? "Yes" : "No"}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-sm text-slate-500">Follow-up needed</p>
              <p className="mt-2 font-semibold text-slate-100">{checkout.followUpNeeded ? "Yes" : "No"}</p>
            </div>
          </div>
        </MotionSection>

        <CheckoutActionBar checkoutId={checkout.id} />

        <div className="grid gap-6">
          <CheckoutDetailSection eyebrow="Findings" title="Notes and findings">
            <p className="max-w-4xl text-sm leading-6 text-slate-400">
              {detail.notes || "No notes recorded for this checkout yet."}
            </p>
          </CheckoutDetailSection>

          <section className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
            <CheckoutDetailSection eyebrow="Inspection" title="Inspection handoff">
              {detail.linkedInspection ? (
                <div className="grid gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-sm text-slate-500">Inspection type</p>
                    <p className="mt-2 font-semibold text-slate-100">
                      {detail.linkedInspection.inspectionType}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-sm text-slate-500">Status</p>
                    <p className="mt-2 font-semibold text-slate-100">{detail.linkedInspection.status}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-sm text-slate-500">Scheduled date</p>
                    <p className="mt-2 font-semibold text-slate-100">
                      {detail.linkedInspection.scheduledDate}
                    </p>
                  </div>
                  <Link
                    href={`/inspections/${detail.linkedInspection.id}`}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                  >
                    View inspection
                  </Link>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                  Not linked to an inspection yet. Use &quot;Handoff to Inspection&quot; above to schedule one.
                </div>
              )}
            </CheckoutDetailSection>

            <CheckoutDetailSection eyebrow="Lifecycle" title="Checkout timeline">
              <CheckoutLifecycleTimeline steps={detail.timeline} />
            </CheckoutDetailSection>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <CheckoutDetailSection
              eyebrow="Related Work"
              title="Issues on this unit"
              helper={`${detail.relatedIssues.length} issue(s)`}
            >
              {detail.relatedIssues.length > 0 ? (
                <div className="space-y-3">
                  {detail.relatedIssues.map((issue) => (
                    <Link
                      key={issue.id}
                      href={`/issues/${issue.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <p className="font-semibold text-slate-100">{issue.title}</p>
                        <div className="text-sm sm:text-right">
                          <p className="font-medium text-slate-200">{issue.status}</p>
                          <p className="mt-1 text-slate-500">{issue.priority}</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                  No issues are currently logged for this unit.
                </div>
              )}
            </CheckoutDetailSection>

            <CheckoutDetailSection
              eyebrow="Related Work"
              title="Tasks on this unit"
              helper={`${detail.relatedTasks.length} task(s)`}
            >
              {detail.relatedTasks.length > 0 ? (
                <div className="space-y-3">
                  {detail.relatedTasks.map((task) => (
                    <Link
                      key={task.id}
                      href={`/tasks/${task.id}`}
                      className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                    >
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <p className="font-semibold text-slate-100">{task.title}</p>
                        <div className="text-sm sm:text-right">
                          <p className="font-medium text-slate-200">{task.status}</p>
                          <p className="mt-1 text-slate-500">Due {task.dueDate}</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                  No tasks are currently attached to this unit.
                </div>
              )}
            </CheckoutDetailSection>
          </section>

          <CheckoutDetailSection eyebrow="Activity" title="Recent activity">
            {detail.recentActivity.length > 0 ? (
              <div className="space-y-3">
                {detail.recentActivity.map((activity) => (
                  <article key={activity.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />
                      <div>
                        <p className="font-medium text-slate-100">{activity.title}</p>
                        <p className="mt-1 text-sm text-slate-500">{activity.description}</p>
                        <p className="mt-1 text-xs text-slate-600">{activity.time}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                No activity recorded yet.
              </div>
            )}
          </CheckoutDetailSection>
        </div>
      </div>
    </AppShell>
  );
}
