import Link from "next/link";

import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import AreaReadinessBoard from "@/components/readiness/AreaReadinessBoard";
import ReadinessLegend from "@/components/readiness/ReadinessLegend";
import VisualRiskPanel from "@/components/readiness/VisualRiskPanel";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import VerifiedInventoryBadge from "@/components/ui/VerifiedInventoryBadge";
import { getActiveRepository } from "@/lib/environment/resolve";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

const numberFormatter = new Intl.NumberFormat("en-US");

export default async function ReadinessMapPage() {
  const repository = await getActiveRepository();
  const board = repository.getReadinessBoard();
  const totals = repository.getPortfolioReadinessTotals(board);
  const portfolioPercent =
    totals.totalUnits === 0 ? 0 : Math.round((totals.readyUnits / totals.totalUnits) * 100);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Link href="/" className="font-medium text-cyan-400 hover:text-cyan-300">
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">Graphical Readiness Map</span>
        </div>

        <PageHeader
          eyebrow="University Housing Operations"
          title="Graphical Readiness Map"
          description="A 2D command-board view of readiness, issue pressure, and inspection progress across every verified building and housing area — grouped, not a per-unit render, so it stays fast and mobile-usable."
          badges={
            <>
              <VerifiedInventoryBadge />
              <DemoDataBadge />
            </>
          }
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ReadinessLegend />
            <div className="flex flex-wrap gap-5 text-sm">
              <div>
                <span className="text-slate-500">Portfolio</span>{" "}
                <span className="font-semibold text-cyan-300">{portfolioPercent}% ready</span>
              </div>
              <div>
                <span className="text-slate-500">Buildings</span>{" "}
                <span className="font-semibold text-slate-100">
                  {numberFormatter.format(totals.totalBuildings)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Units</span>{" "}
                <span className="font-semibold text-slate-100">
                  {numberFormatter.format(totals.totalUnits)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Blockers</span>{" "}
                <span className="font-semibold text-red-300">
                  {numberFormatter.format(totals.blockerCount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Not inspected</span>{" "}
                <span className="font-semibold text-slate-300">
                  {numberFormatter.format(totals.notInspectedUnits)}
                </span>
              </div>
            </div>
          </div>
        </GlassCard>

        <MotionSection
          padding="p-6"
          className="mb-6"
          eyebrow="Command Board"
          title="Readiness by housing area and building"
          helper="Each tile is one building — color and % show readiness, the flame shows active blockers."
        >
          <AreaReadinessBoard entries={board} />
        </MotionSection>

        <MotionSection
          padding="p-6"
          delay={0.08}
          eyebrow="Pressure"
          title="Highest-risk buildings"
          helper="Risk = (blockers x3) + open issues + not-inspected units"
        >
          <VisualRiskPanel entries={board} limit={6} />
        </MotionSection>
      </div>
    </AppShell>
  );
}
