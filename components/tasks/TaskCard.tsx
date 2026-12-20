import Link from "next/link";

import GlassCard from "@/components/ui/GlassCard";
import StatusPill, { getPriorityTone, getTaskStatusTone } from "@/components/ui/StatusPill";
import type { HousingTask } from "@/data/tasks";

type TaskCardProps = {
  task: HousingTask;
  delay?: number;
};

export default function TaskCard({ task, delay = 0 }: TaskCardProps) {
  return (
    <GlassCard delay={delay} padding="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            Task Record
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
            {task.title}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {task.location} / {task.buildingName}
            {task.unitIdentifier ? ` / ${task.unitIdentifier}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          <StatusPill tone={getPriorityTone(task.priority)}>
            {task.priority}
          </StatusPill>
          <StatusPill tone={getTaskStatusTone(task.status)}>
            {task.status}
          </StatusPill>
        </div>
      </div>

      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Task type</p>
          <p className="mt-1 font-medium text-slate-100">{task.taskType}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Assigned staff</p>
          <p className="mt-1 font-medium text-slate-100">
            {task.assignedStaff}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Assigned team</p>
          <p className="mt-1 font-medium text-slate-100">
            {task.assignedTeam}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Due</p>
          <p className="mt-1 font-medium text-slate-100">
            {task.dueDate} / {task.dueTime}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Related:{" "}
          <span className="font-medium text-slate-300">
            {task.relatedReference ?? "None"}
          </span>
        </p>

        <Link
          href={`/tasks/${task.id}`}
          className="rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
        >
          View task
        </Link>
      </div>
    </GlassCard>
  );
}
