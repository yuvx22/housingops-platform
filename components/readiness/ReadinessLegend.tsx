import { readinessStatuses } from "@/data/units";
import { readinessStatusBg } from "@/components/readiness/readinessColors";

type ReadinessLegendProps = {
  className?: string;
};

export default function ReadinessLegend({ className = "" }: ReadinessLegendProps) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      {readinessStatuses.map((status) => (
        <span key={status} className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${readinessStatusBg[status]}`}
            aria-hidden
          />
          {status}
        </span>
      ))}
    </div>
  );
}
