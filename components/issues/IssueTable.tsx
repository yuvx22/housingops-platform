import Link from "next/link";

import StatusPill, { getIssueStatusTone, getPriorityTone } from "@/components/ui/StatusPill";
import type { HousingIssue } from "@/data/issues";

type IssueTableProps = {
  issues: HousingIssue[];
};

export default function IssueTable({ issues }: IssueTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <div className="overflow-x-auto">
        <table className="min-w-[1100px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-[0.16em] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Issue</th>
              <th className="px-4 py-3 font-medium">Location</th>
              <th className="px-4 py-3 font-medium">Space</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Assigned</th>
              <th className="px-4 py-3 font-medium">Dates</th>
              <th className="px-4 py-3 font-medium">Blocker</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {issues.map((issue) => (
              <tr key={issue.id} className="align-top transition-colors duration-150 hover:bg-slate-900/60">
                <td className="px-4 py-4">
                  <p className="font-semibold text-slate-100">{issue.title}</p>
                  <p className="mt-1 text-xs text-cyan-400">{issue.id}</p>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  <p>{issue.location}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {issue.buildingName} / {issue.unitIdentifier}
                  </p>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  {issue.roomOrSpace}
                </td>
                <td className="px-4 py-4 text-slate-300">{issue.category}</td>
                <td className="px-4 py-4">
                  <StatusPill tone={getPriorityTone(issue.priority)}>
                    {issue.priority}
                  </StatusPill>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getIssueStatusTone(issue.status)}>
                    {issue.status}
                  </StatusPill>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  {issue.assignedTeam}
                </td>
                <td className="px-4 py-4 text-slate-300">
                  <p>{issue.createdDate}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Due {issue.dueDate}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={issue.moveInBlocker ? "red" : "neutral"}>
                    {issue.moveInBlocker ? "Yes" : "No"}
                  </StatusPill>
                </td>
                <td className="px-4 py-4">
                  <Link
                    href={`/issues/${issue.id}`}
                    className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                  >
                    View issue
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
