import { MessagesSquare } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import FeedbackForm from "@/components/feedback/FeedbackForm";
import FeedbackList from "@/components/feedback/FeedbackList";
import PageHeader from "@/components/PageHeader";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getAllFeedbackEntries, getFeedbackEntriesForUser } from "@/lib/queries/feedback";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl px-6 py-10">
          <PageHeader
            eyebrow="Pilot Test"
            title="Feedback"
            description="Tell us what worked, what was confusing, and what broke while you were testing HousingOps."
          />

          <EmptyState
            icon={<MessagesSquare size={20} />}
            title="Sign in required"
            description="Sign in with your pilot account to send feedback."
            actions={
              <Link
                href="/login"
                className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                Sign in
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const permissions = getRolePermissions(currentUser.roleKey);
  const myFeedback = getFeedbackEntriesForUser(currentUser.id);
  const allFeedback = permissions?.canAccessAdministration ? getAllFeedbackEntries() : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link href="/" className="font-medium text-cyan-400 hover:text-cyan-300">
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <Link href="/pilot" className="font-medium text-cyan-400 hover:text-cyan-300">
            Pilot Guide
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Feedback</span>
        </div>

        <PageHeader
          eyebrow="Pilot Test"
          title="Feedback"
          description="Signed in as this account, so we know which role reported what. Feedback is stored locally in this environment and never shared automatically — no resident data belongs in a message here."
          badges={<DemoDataBadge />}
        />

        <GlassCard glow="cyan" interactive={false} padding="p-6" className="mb-8">
          <h2 className="mb-4 text-lg font-semibold text-slate-100">Send feedback</h2>
          <FeedbackForm />
        </GlassCard>

        <div className="mb-8">
          <h2 className="mb-4 text-lg font-semibold text-slate-100">Your feedback</h2>
          <FeedbackList
            entries={myFeedback}
            emptyTitle="No feedback sent yet"
            emptyDescription="Anything you submit above will show up here so you can see it was saved."
          />
        </div>

        {permissions?.canAccessAdministration ? (
          <div>
            <h2 className="mb-4 text-lg font-semibold text-slate-100">All pilot feedback</h2>
            <p className="-mt-2 mb-4 text-sm text-slate-500">
              Visible to Supervisor and Admin roles only — every tester&apos;s feedback across the pilot.
            </p>
            <FeedbackList
              entries={allFeedback}
              emptyTitle="No feedback yet"
              emptyDescription="Once testers start submitting feedback, it will appear here."
              showRole
            />
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
