"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import FadeIn from "@/components/motion/FadeIn";
import MotionMetricCard from "@/components/motion/MotionMetricCard";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getPriorityTone, getVendorStatusTone } from "@/components/ui/StatusPill";
import {
  vendorStatuses,
  type MockVendor,
  type VendorCategory,
  type VendorStatus,
  type VendorWorkOrder,
} from "@/data/vendors";
import type { getVendorBuildingImpact } from "@/lib/queries/vendors";

type VendorsWorkspaceProps = {
  vendors: MockVendor[];
  workOrders: VendorWorkOrder[];
  vendorCategories: VendorCategory[];
  buildingImpact: ReturnType<typeof getVendorBuildingImpact>;
};

type CategoryFilter = "All categories" | VendorCategory;
type StatusFilter = "All statuses" | VendorStatus;
type PriorityFilter = "All priorities" | VendorWorkOrder["priority"];
type BlockerFilter = "All work" | "Blockers only";

const numberFormatter = new Intl.NumberFormat("en-US");

const statusOptions: StatusFilter[] = ["All statuses", ...vendorStatuses];
const priorityOptions: PriorityFilter[] = [
  "All priorities",
  "Low",
  "Medium",
  "High",
  "Urgent",
];
const blockerOptions: BlockerFilter[] = ["All work", "Blockers only"];

export default function VendorsWorkspace({
  vendors,
  workOrders: allWorkOrders,
  vendorCategories,
  buildingImpact: precomputedBuildingImpact,
}: VendorsWorkspaceProps) {
  const categoryOptions: CategoryFilter[] = ["All categories", ...vendorCategories];
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>("All categories");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("All priorities");
  const [blockerFilter, setBlockerFilter] = useState<BlockerFilter>("All work");

  function resetFilters() {
    setSearchQuery("");
    setCategoryFilter("All categories");
    setStatusFilter("All statuses");
    setPriorityFilter("All priorities");
    setBlockerFilter("All work");
  }

  const filteredWorkOrders = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return allWorkOrders.filter((workOrder) => {
      const vendor = vendors.find(
        (candidate) => candidate.name === workOrder.assignedVendor,
      );
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          workOrder.id,
          workOrder.sourceId,
          workOrder.title,
          workOrder.buildingName,
          workOrder.unitIdentifier ?? "",
          workOrder.space,
          workOrder.category,
          workOrder.assignedVendor,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
      const matchesCategory =
        categoryFilter === "All categories" ||
        workOrder.category === categoryFilter;
      const matchesStatus =
        statusFilter === "All statuses" || vendor?.status === statusFilter;
      const matchesPriority =
        priorityFilter === "All priorities" ||
        workOrder.priority === priorityFilter;
      const matchesBlocker =
        blockerFilter === "All work" || workOrder.moveInBlocker;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus &&
        matchesPriority &&
        matchesBlocker
      );
    });
  }, [allWorkOrders, blockerFilter, categoryFilter, priorityFilter, searchQuery, statusFilter, vendors]);

  const overview = useMemo(() => {
    const activeVendors = vendors.filter(
      (vendor) => vendor.activeTaskCount > 0,
    );
    const urgentWork = allWorkOrders.filter(
      (workOrder) => workOrder.priority === "Urgent",
    );
    const buildingsAffected = new Set(
      allWorkOrders.map((workOrder) => workOrder.buildingName),
    );
    const blockerWork = allWorkOrders.filter(
      (workOrder) => workOrder.moveInBlocker,
    );

    return {
      activeVendors: activeVendors.length,
      openVendorTasks: allWorkOrders.length,
      urgentVendorWork: urgentWork.length,
      buildingsAffected: buildingsAffected.size,
      blockerWorkOrders: blockerWork.length,
    };
  }, [vendors, allWorkOrders]);

  const buildingImpact = useMemo(() => precomputedBuildingImpact.slice(0, 6), [precomputedBuildingImpact]);

  return (
    <div className="space-y-6">
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <MotionMetricCard
          title="Active Vendors"
          value={numberFormatter.format(overview.activeVendors)}
          subtitle="With open work"
        />
        <MotionMetricCard
          title="Open Vendor Tasks"
          value={numberFormatter.format(overview.openVendorTasks)}
          subtitle="Issues and tasks combined"
          delay={0.04}
        />
        <MotionMetricCard
          title="Urgent Work"
          value={numberFormatter.format(overview.urgentVendorWork)}
          subtitle="Highest priority vendor queue"
          tone="amber"
          delay={0.08}
        />
        <MotionMetricCard
          title="Buildings Affected"
          value={numberFormatter.format(overview.buildingsAffected)}
          subtitle="Verified inventory buildings"
          delay={0.12}
        />
        <MotionMetricCard
          title="Blocker Work Orders"
          value={numberFormatter.format(overview.blockerWorkOrders)}
          subtitle="Move-in readiness impact"
          tone="red"
          delay={0.16}
        />
      </section>

      <MotionSection
        padding="p-6"
        eyebrow="Vendor Roster"
        title="Active teams and scheduled windows"
        actions={
          <>
            <QuickActionLink
              href="/tasks/new"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Create task
            </QuickActionLink>
            <QuickActionLink
              href="/issues/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Log issue
            </QuickActionLink>
          </>
        }
      >
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {vendors.map((vendor, index) => (
            <FadeIn
              key={vendor.id}
              delay={Math.min(index, 8) * 0.03}
              className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {vendor.name}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">{vendor.category}</p>
                </div>
                <StatusPill tone={getVendorStatusTone(vendor.status)}>
                  {vendor.status}
                </StatusPill>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Active</p>
                  <p className="mt-1 font-semibold text-slate-100">
                    {vendor.activeTaskCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Urgent</p>
                  <p className="mt-1 font-semibold text-amber-300">
                    {vendor.urgentTaskCount}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-5 text-slate-500">
                {vendor.buildingsAssigned.length} buildings assigned /{" "}
                {vendor.nextWindow}
              </p>
            </FadeIn>
          ))}
        </div>
      </MotionSection>

      <GlassCard glow="none" interactive={false} padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Search</span>
            <div className="relative mt-2">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
              />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search vendor, work order, building, unit, or category"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Category</span>
            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as CategoryFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {categoryOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Vendor status</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {statusOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Priority</span>
            <select
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value as PriorityFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {priorityOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Blockers</span>
            <select
              value={blockerFilter}
              onChange={(event) =>
                setBlockerFilter(event.target.value as BlockerFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {blockerOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
      </GlassCard>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <MotionSection
          padding="p-6"
          eyebrow="Work-order Coordination"
          title={`${numberFormatter.format(filteredWorkOrders.length)} matching work orders`}
          helper="Issues and tasks linked to vendors"
        >
          <div className="space-y-3">
            {filteredWorkOrders.length > 0 ? (
              filteredWorkOrders.slice(0, 80).map((workOrder) => (
                <div
                  key={workOrder.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        {workOrder.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {workOrder.buildingName}
                        {workOrder.unitIdentifier
                          ? ` / ${workOrder.unitIdentifier}`
                          : ""}{" "}
                        / {workOrder.space}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {workOrder.sourceType} {workOrder.sourceId} /{" "}
                        {workOrder.assignedVendor}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <StatusPill tone="neutral">{workOrder.category}</StatusPill>
                      <StatusPill tone={getPriorityTone(workOrder.priority)}>
                        {workOrder.priority}
                      </StatusPill>
                      {workOrder.moveInBlocker ? (
                        <StatusPill tone="red">Blocker</StatusPill>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link
                      href={workOrder.sourceHref}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                    >
                      View {workOrder.sourceType.toLowerCase()}
                    </Link>
                    {workOrder.linkedIssueId ? (
                      <Link
                        href={`/issues/${workOrder.linkedIssueId}`}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                      >
                        Linked issue
                      </Link>
                    ) : null}
                    {workOrder.linkedTaskId ? (
                      <Link
                        href={`/tasks/${workOrder.linkedTaskId}`}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                      >
                        Linked task
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                title="No vendor work found"
                description="No work orders match the current filters. Reset the filters or create a new task for vendor coordination."
                actions={
                  <>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                    >
                      Reset filters
                    </button>
                    <Link
                      href="/tasks/new"
                      className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      Create task
                    </Link>
                  </>
                }
              />
            )}
          </div>
        </MotionSection>

        <MotionSection
          padding="p-6"
          delay={0.08}
          eyebrow="Building Impact"
          title="Top vendor-affected buildings"
        >
          <div className="space-y-3">
            {buildingImpact.map((impact) => (
              <Link
                key={impact.buildingName}
                href={impact.buildingId ? `/units/${impact.buildingId}` : "/units"}
                className="block rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-100">
                      {impact.buildingName}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {impact.categories.join(", ")}
                    </p>
                  </div>
                  <StatusPill tone="amber">{impact.blockerCount} blockers</StatusPill>
                </div>
                <p className="mt-3 text-sm text-slate-400">
                  {impact.workOrderCount} work orders / {impact.urgentCount} urgent
                </p>
              </Link>
            ))}
          </div>
        </MotionSection>
      </section>
    </div>
  );
}
