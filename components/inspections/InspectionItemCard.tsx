import type { ReactNode } from "react";

import FadeIn from "@/components/motion/FadeIn";
import StatusPill from "@/components/ui/StatusPill";
import {
  inspectionIssueCategories,
  inspectionPriorities,
  type InspectionItemResponse,
  type InspectionItemStatus,
  type InspectionTemplateItem,
} from "@/data/inspections";

type InspectionItemCardProps = {
  item: InspectionTemplateItem;
  response: InspectionItemResponse;
  onChange: (updates: Partial<InspectionItemResponse>) => void;
  /** Extra pill(s) rendered next to "Inspection item" — used for the AI-suggested badge. */
  badge?: ReactNode;
  /** When set, renders a "Remove" action — used to delete an AI-drafted item before approval. */
  onRemove?: () => void;
};

const statusOptions: InspectionItemStatus[] = [
  "Pass",
  "Needs Attention",
  "Failed",
  "Not Applicable",
];

const statusStyles: Record<InspectionItemStatus, string> = {
  Pass: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",
  "Needs Attention": "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Failed: "border-red-500/40 bg-red-500/10 text-red-300",
  "Not Applicable": "border-slate-600 bg-slate-800/50 text-slate-300",
};

export default function InspectionItemCard({
  item,
  response,
  onChange,
  badge,
  onRemove,
}: InspectionItemCardProps) {
  return (
    <FadeIn className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-semibold tracking-tight text-slate-100">
            {item.label}
          </h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {item.guidance}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {badge}
          <StatusPill tone="neutral">Inspection item</StatusPill>
          {onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className="rounded-lg border border-red-500/30 px-2 py-1 text-xs font-medium text-red-300 transition-colors duration-150 hover:bg-red-500/10"
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {statusOptions.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => onChange({ status })}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-150 hover:bg-slate-800 ${
              response.status === status
                ? statusStyles[status]
                : "border-slate-700 text-slate-400"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-300">
            Issue category
          </span>
          <select
            value={response.issueCategory}
            onChange={(event) =>
              onChange({
                issueCategory:
                  event.target.value as InspectionItemResponse["issueCategory"],
              })
            }
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          >
            <option value="">No issue category</option>
            {inspectionIssueCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-300">Priority</span>
          <select
            value={response.priority}
            onChange={(event) =>
              onChange({
                priority: event.target.value as InspectionItemResponse["priority"],
              })
            }
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          >
            {inspectionPriorities.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-sm font-medium text-slate-300">Notes</span>
        <textarea
          value={response.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          placeholder="Add inspection notes for this item"
          rows={3}
          className="mt-2 w-full resize-none rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
        />
      </label>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={response.photoPlaceholder}
            onChange={(event) =>
              onChange({ photoPlaceholder: event.target.checked })
            }
            className="h-4 w-4 accent-cyan-500"
          />
          Photo placeholder
        </label>

        <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={response.moveInBlocker}
            onChange={(event) =>
              onChange({ moveInBlocker: event.target.checked })
            }
            className="h-4 w-4 accent-cyan-500"
          />
          Move-in blocker
        </label>
      </div>
    </FadeIn>
  );
}
