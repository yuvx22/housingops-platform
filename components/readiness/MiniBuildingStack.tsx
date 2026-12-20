import { Sofa } from "lucide-react";

import { readinessStatusBg } from "@/components/readiness/readinessColors";
import { readinessStatuses } from "@/data/units";
import type { EnrichedFloorReadiness } from "@/lib/queries/units";

type MiniBuildingStackProps = {
  floors: EnrichedFloorReadiness[];
};

export default function MiniBuildingStack({ floors }: MiniBuildingStackProps) {
  if (floors.length === 0) {
    return (
      <p className="text-sm text-slate-500">No floor structure recorded for this building.</p>
    );
  }

  // Rendered top-down (last floor first) so the stack reads like a building
  // elevation, matching how a supervisor would scan it in person.
  const topDown = [...floors].reverse();

  return (
    <div className="space-y-2">
      {topDown.map((floor) => (
        <div
          key={floor.id}
          className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
        >
          <div className="w-24 shrink-0">
            <p className="truncate text-xs font-semibold text-slate-200">{floor.name}</p>
            <p className="text-[11px] text-slate-500">{floor.unitCount} units</p>
          </div>

          <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-slate-900">
            {floor.unitCount === 0 ? (
              <div className="h-full w-full bg-slate-800" title="No units on this floor" />
            ) : (
              readinessStatuses.map((status) => {
                const count = floor.statusCounts[status];
                if (count === 0) return null;
                const width = (count / floor.unitCount) * 100;

                return (
                  <div
                    key={status}
                    className={readinessStatusBg[status]}
                    style={{ width: `${width}%` }}
                    title={`${status}: ${count}`}
                  />
                );
              })
            )}
          </div>

          {floor.commonSpaceCount > 0 ? (
            <span
              className="flex shrink-0 items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-400"
              title={`${floor.commonSpaceCount} common/shared space(s) on this floor`}
            >
              <Sofa size={11} />
              {floor.commonSpaceCount}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
