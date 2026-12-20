import ReadinessHeatMap from "@/components/readiness/ReadinessHeatMap";
import { getReadinessTone, toneText } from "@/components/readiness/readinessColors";
import GlassCard from "@/components/ui/GlassCard";
import type { RealInventoryBuilding } from "@/core/inventory/import/real-inventory-template";
import type { BuildingReadinessBoardEntry } from "@/lib/queries/units";

type HousingArea = RealInventoryBuilding["housingArea"];

type AreaReadinessBoardProps = {
  entries: BuildingReadinessBoardEntry[];
  compact?: boolean;
};

const numberFormatter = new Intl.NumberFormat("en-US");

const areaOrder: HousingArea[] = [
  "Harborview Residence Halls",
  "Harborview Apartments",
  "Crestline Village",
];

export default function AreaReadinessBoard({ entries, compact = false }: AreaReadinessBoardProps) {
  const areas = areaOrder
    .map((area) => ({
      area,
      areaEntries: entries.filter((entry) => entry.building.housingArea === area),
    }))
    .filter((group) => group.areaEntries.length > 0);

  return (
    <div className="space-y-5">
      {areas.map(({ area, areaEntries }, index) => {
        const totalUnits = areaEntries.reduce((total, entry) => total + entry.summary.totalUnits, 0);
        const readyUnits = areaEntries.reduce(
          (total, entry) =>
            total + entry.summary.statusCounts.Ready + entry.summary.statusCounts["Provisionally Ready"],
          0,
        );
        const blockerCount = areaEntries.reduce((total, entry) => total + entry.summary.blockerCount, 0);
        const areaPercent = totalUnits === 0 ? 0 : Math.round((readyUnits / totalUnits) * 100);
        const tone = getReadinessTone(areaPercent);

        return (
          <GlassCard key={area} padding={compact ? "p-4" : "p-5"} glow="none" delay={index * 0.05}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-400">{area}</p>
                <p className={`mt-1 text-2xl font-bold tracking-tight ${toneText[tone]}`}>
                  {areaPercent}% ready or provisional
                </p>
              </div>
              <div className="flex gap-4 text-right text-xs text-slate-400">
                <div>
                  <p className="text-sm font-semibold text-slate-100">{areaEntries.length}</p>
                  <p>buildings</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {numberFormatter.format(totalUnits)}
                  </p>
                  <p>units</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-red-300">
                    {numberFormatter.format(blockerCount)}
                  </p>
                  <p>blockers</p>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <ReadinessHeatMap entries={areaEntries} compact={compact} />
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}
