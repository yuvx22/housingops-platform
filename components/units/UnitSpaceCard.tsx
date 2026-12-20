import FadeIn from "@/components/motion/FadeIn";
import StatusPill, { type PillTone } from "@/components/ui/StatusPill";
import type { UnitSpaceDetail } from "@/data/units";

type UnitSpaceCardProps = {
  space: UnitSpaceDetail;
  delay?: number;
};

const stateTone: Record<UnitSpaceDetail["inspectionState"], PillTone> = {
  Passed: "cyan",
  "Needs Follow-Up": "amber",
  Blocked: "red",
  "Not Inspected": "neutral",
};

export default function UnitSpaceCard({ space, delay = 0 }: UnitSpaceCardProps) {
  return (
    <FadeIn
      delay={delay}
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold tracking-tight text-slate-100">
            {space.name}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {space.issueCount} open issues
          </p>
        </div>

        <StatusPill tone={stateTone[space.inspectionState]}>
          {space.inspectionState}
        </StatusPill>
      </div>

      <div className="mt-4 border-t border-slate-800 pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Recent inspection</span>
          <span className="font-medium text-slate-200">
            {space.mostRecentInspection}
          </span>
        </div>
      </div>

      <button className="mt-4 w-full rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800">
        Inspect space
      </button>
    </FadeIn>
  );
}
