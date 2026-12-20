"use client";

import { useState, useTransition } from "react";

import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getPriorityTone, getWorkOrderStatusTone } from "@/components/ui/StatusPill";
import {
  acceptOrStartWorkOrder,
  cancelWorkOrder,
  createWorkOrderFromIssue,
  markWorkOrderComplete,
  markWorkOrderReworkRequired,
  scheduleWorkOrder,
} from "@/lib/actions/workOrders";
import type { SimulationOpenIssueOption, SimulationVendorOption, SimulationWorkOrder } from "@/lib/queries/workOrders";

// The Simulation environment's real, honest vendor/work-order surface
// (Phase 3B) -- every action here calls a server action that reads and
// writes the isolated simulation database's real `work_orders` table, not
// a derived/heuristic view. Deliberately simple: a create form plus a flat
// list of work orders with the state-appropriate action buttons. Not a
// Simulation Control Center -- no marketplace, no vendor portal, no
// scheduling calendar.
export default function SimulationVendorsWorkspace({
  vendors,
  workOrders,
  openIssues,
}: {
  vendors: SimulationVendorOption[];
  workOrders: SimulationWorkOrder[];
  openIssues: SimulationOpenIssueOption[];
}) {
  const [selectedIssueId, setSelectedIssueId] = useState("");
  const [selectedVendorId, setSelectedVendorId] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submitCreate() {
    setCreateError(null);
    if (!selectedIssueId || !selectedVendorId) {
      setCreateError("Select both an issue and a vendor before creating a work order.");
      return;
    }

    startTransition(async () => {
      const result = await createWorkOrderFromIssue({ issueId: selectedIssueId, vendorId: selectedVendorId });
      if ("error" in result) {
        setCreateError(result.error);
        return;
      }
      setSelectedIssueId("");
      setSelectedVendorId("");
    });
  }

  function runAction(action: () => Promise<{ error: string } | { success: true; workOrderId: string }>) {
    setActionError(null);
    startTransition(async () => {
      const result = await action();
      if ("error" in result) setActionError(result.error);
    });
  }

  return (
    <div className="space-y-6">
      <MotionSection padding="p-5" eyebrow="Vendor Catalog" title="Simulation vendor categories">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vendors.map((vendor) => (
            <div key={vendor.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="font-semibold text-slate-100">{vendor.name}</p>
              <p className="mt-1 text-sm text-slate-500">{vendor.category}</p>
              <p className="mt-2 text-xs text-slate-600">{vendor.status}</p>
            </div>
          ))}
        </div>
      </MotionSection>

      <MotionSection padding="p-5" delay={0.04} eyebrow="Work Order" title="Create a work order from an open issue">
        <div className="grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Issue</span>
            <select
              value={selectedIssueId}
              onChange={(event) => setSelectedIssueId(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select an issue</option>
              {openIssues.map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issue.buildingName} / {issue.unitIdentifier} — {issue.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Vendor</span>
            <select
              value={selectedVendorId}
              onChange={(event) => setSelectedVendorId(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select a vendor</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name} ({vendor.category})
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={submitCreate}
              disabled={isPending}
              className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Create work order
            </button>
          </div>
        </div>

        {openIssues.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No open issues are currently eligible for a new work order.</p>
        ) : null}
        {createError ? <p className="mt-3 text-sm text-red-300">{createError}</p> : null}
      </MotionSection>

      <MotionSection padding="p-5" delay={0.08} eyebrow="Work Orders" title="Simulation work order queue">
        {actionError ? (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{actionError}</div>
        ) : null}

        {workOrders.length === 0 ? (
          <GlassCard glow="none" interactive={false} padding="p-5">
            <p className="text-sm text-slate-400">No work orders yet. Create one above from an open issue.</p>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {workOrders.map((workOrder) => (
              <div key={workOrder.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-100">
                      {workOrder.issueTitle ?? "Unlinked work order"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {workOrder.buildingName ?? "Unknown building"} / {workOrder.unitIdentifier ?? "Unknown unit"} —{" "}
                      {workOrder.vendorName} ({workOrder.vendorCategory})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={getPriorityTone(workOrder.priority)}>{workOrder.priority}</StatusPill>
                    <StatusPill tone={getWorkOrderStatusTone(workOrder.status)} dot>
                      {workOrder.status}
                    </StatusPill>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>Due {workOrder.dueDate ?? "unscheduled"}</span>
                  <span>·</span>
                  <span>Updated {workOrder.updatedAt.slice(0, 10)}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {workOrder.status === "Requested" ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => runAction(() => scheduleWorkOrder(workOrder.id))}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Schedule
                    </button>
                  ) : null}
                  {(workOrder.status === "Scheduled" || workOrder.status === "Rework Required") ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => runAction(() => acceptOrStartWorkOrder(workOrder.id))}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {workOrder.status === "Rework Required" ? "Restart" : "Accept / Start"}
                    </button>
                  ) : null}
                  {workOrder.status === "In Progress" ? (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => runAction(() => markWorkOrderComplete(workOrder.id))}
                        className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Mark complete
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => runAction(() => markWorkOrderReworkRequired(workOrder.id))}
                        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Mark failed / rework required
                      </button>
                    </>
                  ) : null}
                  {workOrder.status !== "Completed" && workOrder.status !== "Cancelled" ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => runAction(() => cancelWorkOrder(workOrder.id))}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-400 hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </MotionSection>
    </div>
  );
}
