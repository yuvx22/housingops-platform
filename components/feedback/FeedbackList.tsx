import { MessageSquare } from "lucide-react";

import EmptyState from "@/components/ui/EmptyState";
import type { FeedbackEntry } from "@/lib/queries/feedback";

const categoryTone: Record<FeedbackEntry["category"], string> = {
  Bug: "border-red-500/30 bg-red-500/10 text-red-200",
  Confusing: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  Suggestion: "border-cyan-500/30 bg-cyan-500/10 text-cyan-200",
  Praise: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  Other: "border-slate-600 bg-slate-800/60 text-slate-300",
};

type FeedbackListProps = {
  entries: FeedbackEntry[];
  emptyTitle: string;
  emptyDescription: string;
  showRole?: boolean;
};

export default function FeedbackList({ entries, emptyTitle, emptyDescription, showRole = false }: FeedbackListProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare size={20} />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <div key={entry.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${categoryTone[entry.category]}`}
              >
                {entry.category}
              </span>
              {entry.page ? <span className="text-xs text-slate-500">{entry.page}</span> : null}
              {showRole ? <span className="text-xs text-slate-500">{entry.roleLabel}</span> : null}
            </div>
            <span className="text-xs text-slate-600">{new Date(entry.createdAt).toLocaleString()}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-300">{entry.message}</p>
        </div>
      ))}
    </div>
  );
}
