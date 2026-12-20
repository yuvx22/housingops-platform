import { Flame } from "lucide-react";
import Link from "next/link";

import { getReadinessTone, toneBg, toneBorder, toneText } from "@/components/readiness/readinessColors";
import type { BuildingReadinessBoardEntry } from "@/lib/queries/units";

type ReadinessHeatMapProps = {
  entries: BuildingReadinessBoardEntry[];
  compact?: boolean;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default function ReadinessHeatMap({ entries, compact = false }: ReadinessHeatMapProps) {
  return (
    <div
      className={`grid gap-2.5 ${
        compact
          ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
          : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      }`}
    >
      {entries.map(({ building, summary, riskScore, readinessPercent }) => {
        const tone = getReadinessTone(readinessPercent);

        return (
          <Link
            key={building.id}
            href={`/units/${building.id}`}
            title={`${building.name}: ${readinessPercent}% ready, ${summary.blockerCount} blocker(s), ${summary.openIssueCount} open issue(s)`}
            className={`group flex flex-col justify-between gap-3 rounded-xl border p-3 transition-colors duration-150 hover:border-white/40 ${toneBg[tone]} ${toneBorder[tone]}`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="line-clamp-2 text-xs font-semibold leading-tight text-slate-100">
                {building.name}
              </p>
              {summary.blockerCount > 0 ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-slate-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                  <Flame size={10} />
                  {summary.blockerCount}
                </span>
              ) : null}
            </div>

            <div>
              <p className={`text-xl font-bold leading-none ${toneText[tone]}`}>
                {readinessPercent}%
              </p>
              {!compact ? (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {numberFormatter.format(building.totalUnits)} units · risk {riskScore}
                </p>
              ) : null}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
