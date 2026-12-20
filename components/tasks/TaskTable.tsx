import Link from "next/link";

import StatusPill, { getPriorityTone, getTaskStatusTone } from "@/components/ui/StatusPill";
import type { HousingTask } from "@/data/tasks";

type TaskTableProps = {
  tasks: HousingTask[];
};

export default function TaskTable({ tasks }: TaskTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <div className="overflow-x-auto">
        <table className="min-w-[1120px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-[0.16em] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Task</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Location</th>
              <th className="px-4 py-3 font-medium">Staff</th>
              <th className="px-4 py-3 font-medium">Team</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Due</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {tasks.map((task) => (
              <tr key={task.id} className="align-top transition-colors duration-150 hover:bg-slate-900/60">
                <td className="px-4 py-4">
                  <p className="font-semibold text-slate-100">{task.title}</p>
                  <p className="mt-1 text-xs text-cyan-400">{task.id}</p>
                </td>
                <td className="px-4 py-4 text-slate-300">{task.taskType}</td>
                <td className="px-4 py-4 text-slate-300">
                  <p>{task.location}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {task.buildingName}
                    {task.unitIdentifier ? ` / ${task.unitIdentifier}` : ""}
                  </p>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  {task.assignedStaff}
                </td>
                <td className="px-4 py-4 text-slate-300">
                  {task.assignedTeam}
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getPriorityTone(task.priority)}>
                    {task.priority}
                  </StatusPill>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getTaskStatusTone(task.status)}>
                    {task.status}
                  </StatusPill>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  <p>{task.dueDate}</p>
                  <p className="mt-1 text-xs text-slate-500">{task.dueTime}</p>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  {task.relatedReference ?? "None"}
                </td>
                <td className="px-4 py-4">
                  <Link
                    href={`/tasks/${task.id}`}
                    className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                  >
                    View task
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
