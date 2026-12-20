import GlassCard from "@/components/ui/GlassCard";

type FloorPlanDonutSegment = {
  label: string;
  value: number;
  color: string;
};

type FloorPlanDonutProps = {
  segments: FloorPlanDonutSegment[];
};

export default function FloorPlanDonut({ segments }: FloorPlanDonutProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let runningTotal = 0;

  const gradientStops = segments
    .map((segment) => {
      const start = total === 0 ? 0 : Math.round((runningTotal / total) * 100);
      runningTotal += segment.value;
      const end = total === 0 ? 0 : Math.round((runningTotal / total) * 100);

      return `${segment.color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <GlassCard padding="p-5" delay={0.1}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div
          className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              total === 0
                ? "#1e293b"
                : `conic-gradient(${gradientStops}, #1e293b 0)`,
          }}
        >
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-900 text-center">
            <div>
              <p className="text-2xl font-bold text-cyan-300">{total}</p>
              <p className="text-xs text-slate-500">units</p>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-400">
            Floor-plan distribution
          </p>
          <div className="mt-4 grid gap-2">
            {segments.map((segment) => (
              <div
                key={segment.label}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2 text-slate-300">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="truncate">{segment.label}</span>
                </span>
                <span className="font-semibold text-slate-100">
                  {segment.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
