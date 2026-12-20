import Link from "next/link";

import GlassCard from "@/components/ui/GlassCard";
import StatusPill, { getIssueStatusTone, getPriorityTone } from "@/components/ui/StatusPill";
import type { HousingIssue } from "@/data/issues";

type IssueCardProps = {
  issue: HousingIssue;
  delay?: number;
};

export default function IssueCard({ issue, delay = 0 }: IssueCardProps) {
  return (
    <GlassCard delay={delay} padding="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            Issue Record
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
            {issue.title}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {issue.location} / {issue.buildingName} / {issue.unitIdentifier}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          <StatusPill tone={getPriorityTone(issue.priority)}>
            {issue.priority}
          </StatusPill>
          <StatusPill tone={getIssueStatusTone(issue.status)}>
            {issue.status}
          </StatusPill>
        </div>
      </div>

      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Room or space</p>
          <p className="mt-1 font-medium text-slate-100">
            {issue.roomOrSpace}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Category</p>
          <p className="mt-1 font-medium text-slate-100">{issue.category}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Assigned team</p>
          <p className="mt-1 font-medium text-slate-100">
            {issue.assignedTeam}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Dates</p>
          <p className="mt-1 font-medium text-slate-100">
            {issue.createdDate} / Due {issue.dueDate}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <StatusPill tone={issue.moveInBlocker ? "red" : "neutral"}>
          {issue.moveInBlocker ? "Move-in blocker" : "Not blocking move-in"}
        </StatusPill>

        <Link
          href={`/issues/${issue.id}`}
          className="rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
        >
          View issue
        </Link>
      </div>
    </GlassCard>
  );
}
