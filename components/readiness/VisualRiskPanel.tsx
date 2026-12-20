import Link from "next/link";

import RiskBadge from "@/components/ui/RiskBadge";
import type { BuildingReadinessBoardEntry } from "@/lib/queries/units";

type VisualRiskPanelProps = {
  entries: BuildingReadinessBoardEntry[];
  limit?: number;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export default function VisualRiskPanel({ entries, limit = 6 }: VisualRiskPanelProps) {
  const ranked = [...entries]
    .sort((first, second) => second.riskScore - first.riskScore)
    .slice(0, limit);
  const maxRiskScore = Math.max(1, ...ranked.map((entry) => entry.riskScore));

  return (
    <div className="space-y-3">
      {ranked.map(({ building, summary, riskScore }) => {
        const blockerWidth = (summary.blockerCount * 3 * 100) / maxRiskScore;
        const issueWidth = (summary.openIssueCount * 100) / maxRiskScore;
        const notInspectedWidth = (summary.statusCounts["Not Inspected"] * 100) / maxRiskScore;

        return (
          <Link
            key={building.id}
            href={`/units/${building.id}`}
            className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-100">{building.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {building.location} / {building.housingArea}
                </p>
              </div>
              <RiskBadge score={riskScore} />
            </div>

            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-900">
              <div
                className="bg-red-500"
                style={{ width: `${blockerWidth}%` }}
                title={`Blocker pressure: ${summary.blockerCount}`}
              />
              <div
                className="bg-amber-400"
                style={{ width: `${issueWidth}%` }}
                title={`Open issues: ${summary.openIssueCount}`}
              />
              <div
                className="bg-slate-600"
                style={{ width: `${notInspectedWidth}%` }}
                title={`Not inspected: ${summary.statusCounts["Not Inspected"]}`}
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>{numberFormatter.format(summary.blockerCount)} blockers</span>
              <span>{numberFormatter.format(summary.openIssueCount)} open issues</span>
              <span>{numberFormatter.format(summary.statusCounts["Not Inspected"])} not inspected</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
