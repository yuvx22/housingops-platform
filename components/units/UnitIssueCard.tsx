import FadeIn from "@/components/motion/FadeIn";
import StatusPill, { getPriorityTone } from "@/components/ui/StatusPill";
import type { UnitOpenIssue } from "@/data/units";

type UnitIssueCardProps = {
  issue: UnitOpenIssue;
  delay?: number;
};

export default function UnitIssueCard({ issue, delay = 0 }: UnitIssueCardProps) {
  return (
    <FadeIn
      delay={delay}
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            {issue.category}
          </p>
          <h3 className="mt-2 font-semibold tracking-tight text-slate-100">
            {issue.location}
          </h3>
        </div>

        <StatusPill tone={getPriorityTone(issue.priority)}>
          {issue.priority}
        </StatusPill>
      </div>

      <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Assigned team</span>
          <span className="font-medium text-slate-200">
            {issue.assignedTeam}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Status</span>
          <span className="font-medium text-slate-200">{issue.status}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Due window</span>
          <span className="font-medium text-slate-200">{issue.dueWindow}</span>
        </div>
      </div>

      <button className="mt-4 w-full rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800">
        View issue
      </button>
    </FadeIn>
  );
}
