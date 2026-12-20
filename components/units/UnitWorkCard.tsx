import FadeIn from "@/components/motion/FadeIn";
import StatusPill from "@/components/ui/StatusPill";
import type { UnitAssignedWork } from "@/data/units";

type UnitWorkCardProps = {
  work: UnitAssignedWork;
  delay?: number;
};

export default function UnitWorkCard({ work, delay = 0 }: UnitWorkCardProps) {
  return (
    <FadeIn
      delay={delay}
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            {work.category}
          </p>
          <h3 className="mt-2 font-semibold tracking-tight text-slate-100">
            {work.title}
          </h3>
        </div>

        <StatusPill tone="neutral">{work.status}</StatusPill>
      </div>

      <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Assigned team</span>
          <span className="font-medium text-slate-200">
            {work.assignedTeam}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Due window</span>
          <span className="font-medium text-slate-200">{work.dueWindow}</span>
        </div>
      </div>
    </FadeIn>
  );
}
