import { Building2 } from "lucide-react";
import Link from "next/link";

import GlassCard from "@/components/ui/GlassCard";
import ProgressRing from "@/components/ui/ProgressRing";
import StatusPill, { type PillTone } from "@/components/ui/StatusPill";
import type { UnitBuilding } from "@/data/units";

type BuildingCardProps = {
  building: UnitBuilding;
  delay?: number;
};

const typeStyles: Record<UnitBuilding["buildingType"], { label: string; tone: PillTone }> = {
  apartment: { label: "Apartment", tone: "cyan" },
  residence_hall: { label: "Residence Hall", tone: "emerald" },
  crestline: { label: "Crestline Apartment", tone: "sky" },
};

const numberFormatter = new Intl.NumberFormat("en-US");

function getBuildingCategoryLabel(building: UnitBuilding) {
  if (building.buildingType === "crestline" && building.floorPlanMix.Townhome) {
    return "Townhome";
  }

  return typeStyles[building.buildingType].label;
}

export default function BuildingCard({ building, delay = 0 }: BuildingCardProps) {
  const readiness = Math.round(
    (building.readyUnits / building.totalUnits) * 100,
  );
  const typeStyle = typeStyles[building.buildingType];
  const categoryLabel = getBuildingCategoryLabel(building);

  return (
    <GlassCard delay={delay} padding="p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-cyan-400">
            <Building2 size={14} />
            <p className="text-xs font-medium uppercase tracking-[0.2em]">
              {building.location}
            </p>
          </div>
          <h2 className="mt-2 truncate text-xl font-semibold tracking-tight text-slate-50">
            {building.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{building.housingArea}</p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-3">
          <StatusPill tone={typeStyle.tone}>{categoryLabel}</StatusPill>
          <ProgressRing
            value={readiness}
            size={64}
            strokeWidth={6}
            label={`${readiness}%`}
            tone={readiness >= 70 ? "cyan" : readiness >= 40 ? "amber" : "red"}
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-slate-100">
            {numberFormatter.format(building.totalUnits)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Physical</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-slate-100">
            {numberFormatter.format(building.standardLabelCount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Labels</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-slate-100">
            {numberFormatter.format(
              building.commonSpaceCount || building.sharedRelationshipCount,
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {building.commonSpaceCount > 0 ? "Common" : "Shared"}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-cyan-300">
            {numberFormatter.format(building.readyUnits)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Ready</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-amber-300">
            {numberFormatter.format(building.needsWorkUnits)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Needs work</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-lg font-semibold text-slate-400">
            {numberFormatter.format(building.notInspectedUnits)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Not inspected</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-800">
          <div
            className="bg-cyan-500"
            style={{ width: `${(building.readyUnits / building.totalUnits) * 100}%` }}
            title={`Ready: ${building.readyUnits}`}
          />
          <div
            className="bg-amber-400"
            style={{ width: `${(building.needsWorkUnits / building.totalUnits) * 100}%` }}
            title={`Needs work: ${building.needsWorkUnits}`}
          />
          <div
            className="bg-slate-600"
            style={{ width: `${(building.notInspectedUnits / building.totalUnits) * 100}%` }}
            title={`Not inspected: ${building.notInspectedUnits}`}
          />
        </div>
      </div>

      <Link
        href={`/units/${building.id}`}
        className="mt-6 block w-full rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
      >
        View building
      </Link>
    </GlassCard>
  );
}
