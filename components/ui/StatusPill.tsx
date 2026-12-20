import type { ReactNode } from "react";

export type PillTone =
  | "neutral"
  | "cyan"
  | "sky"
  | "emerald"
  | "amber"
  | "red"
  | "purple";

const toneStyles: Record<PillTone, string> = {
  neutral: "border-slate-700 text-slate-400 bg-slate-800/30",
  cyan: "border-cyan-500/40 text-cyan-300 bg-cyan-500/10",
  sky: "border-sky-500/40 text-sky-300 bg-sky-500/10",
  emerald: "border-emerald-500/40 text-emerald-300 bg-emerald-500/10",
  amber: "border-amber-500/40 text-amber-300 bg-amber-500/10",
  red: "border-red-500/40 text-red-300 bg-red-500/10",
  purple: "border-purple-500/40 text-purple-300 bg-purple-500/10",
};

type StatusPillProps = {
  tone?: PillTone;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
  dot?: boolean;
};

export default function StatusPill({
  tone = "neutral",
  children,
  icon,
  className = "",
  dot = false,
}: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${toneStyles[tone]} ${className}`}
    >
      {dot ? (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
          aria-hidden
        />
      ) : null}
      {icon}
      {children}
    </span>
  );
}

const issuePriorityTone: Record<string, PillTone> = {
  Low: "neutral",
  Medium: "sky",
  High: "amber",
  Urgent: "red",
};

const issueStatusTone: Record<string, PillTone> = {
  Open: "neutral",
  Assigned: "cyan",
  "In Progress": "sky",
  "Waiting for Vendor": "purple",
  "Reinspection Required": "amber",
  Resolved: "emerald",
};

const taskStatusTone: Record<string, PillTone> = {
  Unassigned: "neutral",
  Assigned: "cyan",
  "In Progress": "sky",
  Blocked: "amber",
  Completed: "emerald",
  Overdue: "red",
};

const readinessTone: Record<string, PillTone> = {
  Ready: "cyan",
  "Provisionally Ready": "emerald",
  "Needs Work": "amber",
  "Reinspection Required": "sky",
  "Not Inspected": "neutral",
};

const vendorStatusTone: Record<string, PillTone> = {
  Available: "cyan",
  Scheduled: "sky",
  Delayed: "red",
  "Needs Follow-up": "amber",
};

const inspectionStatusTone: Record<string, PillTone> = {
  Scheduled: "neutral",
  "In Progress": "sky",
  Completed: "cyan",
  "Reinspection Required": "amber",
};

const inspectionItemStatusTone: Record<string, PillTone> = {
  Pass: "cyan",
  "Needs Attention": "amber",
  Failed: "red",
  "Not Applicable": "neutral",
};

export function getPriorityTone(priority: string): PillTone {
  return issuePriorityTone[priority] ?? "neutral";
}

export function getIssueStatusTone(status: string): PillTone {
  return issueStatusTone[status] ?? "neutral";
}

export function getTaskStatusTone(status: string): PillTone {
  return taskStatusTone[status] ?? "neutral";
}

export function getReadinessTone(status: string): PillTone {
  return readinessTone[status] ?? "neutral";
}

export function getVendorStatusTone(status: string): PillTone {
  return vendorStatusTone[status] ?? "neutral";
}

export function getInspectionStatusTone(status: string): PillTone {
  return inspectionStatusTone[status] ?? "neutral";
}

export function getInspectionItemStatusTone(status: string): PillTone {
  return inspectionItemStatusTone[status] ?? "neutral";
}

const checkoutStatusTone: Record<string, PillTone> = {
  Pending: "neutral",
  "In Progress": "sky",
  "Ready for Inspection": "cyan",
  Completed: "emerald",
  "Improper Checkout": "red",
};

const checkoutReviewStatusTone: Record<string, PillTone> = {
  "Not Started": "neutral",
  "In Review": "sky",
  Approved: "emerald",
  Flagged: "amber",
};

const checkoutKeyStatusTone: Record<string, PillTone> = {
  "Not Returned": "amber",
  Returned: "emerald",
  "Lost / Reported": "red",
};

const checkoutHandoffStatusTone: Record<string, PillTone> = {
  "Not Started": "neutral",
  Scheduled: "sky",
  "In Progress": "sky",
  Complete: "emerald",
};

export function getCheckoutStatusTone(status: string): PillTone {
  return checkoutStatusTone[status] ?? "neutral";
}

export function getCheckoutReviewStatusTone(status: string): PillTone {
  return checkoutReviewStatusTone[status] ?? "neutral";
}

export function getCheckoutKeyStatusTone(status: string): PillTone {
  return checkoutKeyStatusTone[status] ?? "neutral";
}

export function getCheckoutHandoffStatusTone(status: string): PillTone {
  return checkoutHandoffStatusTone[status] ?? "neutral";
}

// Phase 3B -- Simulation's real, persisted work orders
// (lib/queries/workOrders.ts). Bayview's Vendors page never renders a
// real work-order status pill (its work orders are derived display
// objects, not persisted rows), so this is Simulation-only.
const workOrderStatusTone: Record<string, PillTone> = {
  Requested: "neutral",
  Scheduled: "sky",
  "In Progress": "cyan",
  "Rework Required": "red",
  Completed: "emerald",
  Cancelled: "neutral",
};

export function getWorkOrderStatusTone(status: string): PillTone {
  return workOrderStatusTone[status] ?? "neutral";
}
