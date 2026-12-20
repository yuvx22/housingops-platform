import type { UnitWorkCategory } from "@/data/units";

type BuildingPressureCardProps = {
  categoryCounts: Record<UnitWorkCategory, number>;
  openIssueCount: number;
  blockerCount: number;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default function BuildingPressureCard({
  categoryCounts,
  openIssueCount,
  blockerCount,
}: BuildingPressureCardProps) {
  const activeCategories = Object.entries(categoryCounts)
    .filter(([category, count]) => category !== "None" && count > 0)
    .sort(([, first], [, second]) => second - first);
  const maxCount = Math.max(1, ...activeCategories.map(([, count]) => count));

  return (
    <div>
      <div className="flex flex-wrap gap-4 text-sm">
        <div>
          <p className="text-xs text-slate-500">Open issues</p>
          <p className="mt-1 text-lg font-semibold text-amber-300">
            {numberFormatter.format(openIssueCount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Blockers</p>
          <p className="mt-1 text-lg font-semibold text-red-300">
            {numberFormatter.format(blockerCount)}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {activeCategories.length > 0 ? (
          activeCategories.map(([category, count]) => (
            <div key={category} className="flex items-center gap-3">
              <p className="w-24 shrink-0 truncate text-xs font-medium text-slate-400">
                {category}
              </p>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-amber-400"
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </div>
              <p className="w-6 shrink-0 text-right text-xs font-semibold text-slate-200">
                {count}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No active work-category pressure right now.</p>
        )}
      </div>
    </div>
  );
}
