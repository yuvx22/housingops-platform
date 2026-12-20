import { ClipboardCheck, MessageSquarePlus, RefreshCcw, ShieldCheck, TriangleAlert, UserCog } from "lucide-react";
import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import RoleWalkthroughCard from "@/components/pilot/RoleWalkthroughCard";
import QuickActionLink from "@/components/motion/QuickActionLink";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";

const knownLimitations = [
  "Single organization / single pilot cohort — multi-university onboarding is not built yet.",
  "All operational data (inspections, issues, tasks, vendors) is deterministic mock data — no real resident, booking, occupancy, or gender data is stored anywhere, and none should be entered.",
  "The verified inventory (buildings, floors, units, rooms) reflects confirmed structural facts only — no raw StarRez source data or room-space IDs are included.",
  "AI Notes Assistant, AI Suggestions, and the Supervisor Assistant run on a deterministic local provider unless an Anthropic API key is configured for this environment — responses are consistent and safe, but not the full Anthropic model unless that key is set.",
  "Evidence uploads and the database both live on local disk in this environment — they persist across restarts here, but are not backed by cloud storage.",
  "There is no email or push notification system yet — audit logs, feedback, and reports are reviewed inside the app only.",
];

export default function PilotGuidePage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-6 py-10">
        <PageHeader
          eyebrow="University Housing Operations"
          title="Pilot Guide"
          description="A short orientation for anyone testing HousingOps for the first time — what to try, what to expect, and how to tell us what you found."
          badges={
            <>
              <VerifiedInventoryBadge />
              <DemoDataBadge />
            </>
          }
          actions={
            <QuickActionLink
              href="/feedback"
              className="block rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Send feedback
            </QuickActionLink>
          }
        />

        <section className="mb-10">
          <h2 className="mb-1 text-lg font-semibold text-slate-100">Role-specific walkthroughs</h2>
          <p className="mb-5 text-sm text-slate-500">
            Sign in as the seeded demo account for your role (see &quot;Accounts and reset&quot; below), then follow the
            steps below. Every step links straight to the page it describes.
          </p>

          <div className="grid gap-5 lg:grid-cols-3">
            <RoleWalkthroughCard
              icon={ClipboardCheck}
              role="RA"
              summary="Inspection to issue, field-side"
              steps={[
                { label: "Start a new inspection", href: "/inspections/new" },
                { label: "Type free-text notes into the AI Notes Assistant and generate a draft" },
                { label: "Review and apply the drafted findings, then submit the inspection" },
                { label: "Open a completed inspection with a failed finding", href: "/inspections" },
                { label: "Use AI Suggestions to turn that finding into an issue (and task, if warranted)" },
              ]}
            />

            <RoleWalkthroughCard
              icon={ShieldCheck}
              role="Supervisor"
              summary="Portfolio oversight and follow-through"
              steps={[
                { label: "Review today's Daily Summary", href: "/daily-summary" },
                { label: "Ask the AI Assistant a portfolio question", href: "/assistant" },
                { label: "Check the Audit Log for a recent human or AI action", href: "/administration/audit-log" },
                { label: "Resolve an open issue", href: "/issues" },
                { label: "Complete an active task", href: "/tasks" },
              ]}
            />

            <RoleWalkthroughCard
              icon={UserCog}
              role="Admin"
              summary="Inventory configuration and reporting"
              steps={[
                { label: "Open Administration and review the verified inventory reports", href: "/administration" },
                { label: "Rename or deactivate a unit in the Inventory Admin Editor (Admin only)" },
                { label: "Confirm the change appears in the Audit Log", href: "/administration/audit-log" },
                { label: "Export the portfolio readiness or inventory audit report (PDF/CSV)", href: "/administration" },
              ]}
            />
          </div>
        </section>

        <section className="mb-10 grid gap-6 lg:grid-cols-2">
          <GlassCard glow="amber" interactive={false} padding="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300">
                <TriangleAlert size={18} />
              </div>
              <p className="font-semibold text-slate-100">Known limitations</p>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-400">
              {knownLimitations.map((limitation) => (
                <li key={limitation} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-600" aria-hidden />
                  <span>{limitation}</span>
                </li>
              ))}
            </ul>
          </GlassCard>

          <GlassCard glow="none" interactive={false} padding="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/40 text-slate-300">
                <RefreshCcw size={18} />
              </div>
              <p className="font-semibold text-slate-100">Accounts and reset</p>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-6 text-slate-400">
              <p>
                Five seeded roles are available — RA, Operations, Supervisor, Admin, and Vendor Coordinator. In local
                development, the <Link href="/login" className="text-cyan-300 hover:text-cyan-200">login page</Link>{" "}
                lists a one-click switcher for each. In a shared pilot environment, ask whoever set it up for your
                account&apos;s email and password.
              </p>
              <p>
                There is no in-app button to wipe demo data — that&apos;s deliberate, so a mis-click can&apos;t erase
                a pilot tester&apos;s work mid-session. Resetting to a clean seeded state is a terminal command run by
                whoever operates the environment:{" "}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">npm run db:reset</code> (wipes
                and reseeds) or <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">npm run db:seed</code>{" "}
                (reseeds in place, safe to re-run any time). See{" "}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">docs/PILOT_GUIDE.md</code> for the
                full runbook.
              </p>
            </div>
          </GlassCard>
        </section>

        <GlassCard glow="cyan" interactive={false} padding="p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                <MessageSquarePlus size={18} />
              </div>
              <div>
                <p className="font-semibold text-slate-100">Found something? Tell us.</p>
                <p className="text-sm text-slate-500">
                  Bugs, confusing screens, ideas, or things that worked well — all of it helps.
                </p>
              </div>
            </div>
            <QuickActionLink
              href="/feedback"
              className="block shrink-0 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Send feedback
            </QuickActionLink>
          </div>
        </GlassCard>
      </div>
    </AppShell>
  );
}
