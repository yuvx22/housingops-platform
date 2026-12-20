import Link from "next/link";

import GlassCard from "@/components/ui/GlassCard";
import StatusPill, { getReadinessTone } from "@/components/ui/StatusPill";
import type { UnitDetail } from "@/data/units";

type UnitCardProps = {
  unit: UnitDetail;
  delay?: number;
};

const categoryStyles = {
  None: "text-slate-400",
  Maintenance: "text-amber-300",
  Cleaning: "text-emerald-300",
  Paint: "text-sky-300",
  Pest: "text-rose-300",
  Plumbing: "text-blue-300",
  Mold: "text-purple-300",
  Furniture: "text-orange-300",
  Appliance: "text-cyan-300",
  Safety: "text-red-300",
} as const;

export default function UnitCard({ unit, delay = 0 }: UnitCardProps) {
  return (
    <GlassCard delay={delay} padding="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            {unit.floor}
          </p>
          <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
            {unit.identifier}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{unit.layoutType}</p>
        </div>

        <StatusPill tone={getReadinessTone(unit.readinessStatus)} dot>
          {unit.readinessStatus}
        </StatusPill>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {unit.roomLabels.slice(0, 6).map((label) => (
          <span
            key={label}
            className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-300"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="mt-5 grid gap-3 text-sm">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-500">Floor plan / room type</span>
          <span className="font-medium text-slate-200">{unit.layoutType}</span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-500">Work category</span>
          <span className={`font-medium ${categoryStyles[unit.workCategory]}`}>
            {unit.workCategory}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-500">Open issues</span>
          <span className="font-medium text-slate-200">
            {unit.openIssueCount}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-500">Assigned team</span>
          <span className="font-medium text-slate-200">
            {unit.assignedTeam}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-500">Due window</span>
          <span className="font-medium text-slate-200">{unit.dueWindow}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Last inspection</span>
          <span className="font-medium text-slate-200">
            {unit.lastInspectionDate}
          </span>
        </div>
      </div>

      <Link
        href={`/units/${unit.buildingId}/${unit.id}`}
        className="mt-5 block w-full rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
      >
        View unit
      </Link>
    </GlassCard>
  );
}
