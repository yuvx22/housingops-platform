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

import StatusPill, { getInspectionStatusTone } from "@/components/ui/StatusPill";
import {
  inspectionHousingAreas,
  inspectionLocations,
  inspectionStatuses,
  inspectionTypes,
  type InspectionType,
  type MockInspectionRecord,
  type MockInspectionStatus,
} from "@/data/inspections";

type InspectionsWorkspaceProps = {
  inspections: MockInspectionRecord[];
};

type StatusFilter = "All statuses" | MockInspectionStatus;
type TypeFilter = "All inspection types" | InspectionType;
type LocationFilter = "All locations" | string;
type HousingAreaFilter = "All housing areas" | string;
type BlockerFilter = "All inspections" | "Blockers only";

const numberFormatter = new Intl.NumberFormat("en-US");

const statusOptions: StatusFilter[] = ["All statuses", ...inspectionStatuses];
const typeOptions: TypeFilter[] = ["All inspection types", ...inspectionTypes];
const locationOptions: LocationFilter[] = ["All locations", ...inspectionLocations];
const housingAreaOptions: HousingAreaFilter[] = [
  "All housing areas",
  ...inspectionHousingAreas,
];
const blockerOptions: BlockerFilter[] = ["All inspections", "Blockers only"];

export default function InspectionsWorkspace({
  inspections,
}: InspectionsWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [typeFilter, setTypeFilter] =
    useState<TypeFilter>("All inspection types");
  const [locationFilter, setLocationFilter] =
    useState<LocationFilter>("All locations");
  const [housingAreaFilter, setHousingAreaFilter] =
    useState<HousingAreaFilter>("All housing areas");
  const [blockerFilter, setBlockerFilter] =
    useState<BlockerFilter>("All inspections");

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("All statuses");
    setTypeFilter("All inspection types");
    setLocationFilter("All locations");
    setHousingAreaFilter("All housing areas");
    setBlockerFilter("All inspections");
  }

  const summary = useMemo(() => {
    return {
      scheduled: inspections.filter((inspection) => inspection.status === "Scheduled")
        .length,
      inProgress: inspections.filter(
        (inspection) => inspection.status === "In Progress",
      ).length,
      completed: inspections.filter((inspection) => inspection.status === "Completed")
        .length,
      failedItems: inspections.reduce(
        (total, inspection) => total + inspection.failedItemCount,
        0,
      ),
      reinspections: inspections.filter(
        (inspection) => inspection.status === "Reinspection Required",
      ).length,
      blockers: inspections.reduce(
        (total, inspection) => total + inspection.blockerCount,
        0,
      ),
    };
  }, [inspections]);

  const filteredInspections = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return inspections.filter((inspection) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          inspection.id,
          inspection.buildingName,
          inspection.unitIdentifier,
          inspection.location,
          inspection.housingArea,
          inspection.layoutType,
          inspection.inspectionType,
          inspection.inspectorName,
          inspection.inspectorTeam,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
      const matchesStatus =
        statusFilter === "All statuses" || inspection.status === statusFilter;
      const matchesType =
        typeFilter === "All inspection types" ||
        inspection.inspectionType === typeFilter;
      const matchesLocation =
        locationFilter === "All locations" ||
        inspection.location === locationFilter;
      const matchesHousingArea =
        housingAreaFilter === "All housing areas" ||
        inspection.housingArea === housingAreaFilter;
      const matchesBlockers =
        blockerFilter === "All inspections" || inspection.blockerCount > 0;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesType &&
        matchesLocation &&
        matchesHousingArea &&
        matchesBlockers
      );
    });
  }, [
    blockerFilter,
    housingAreaFilter,
    inspections,
    locationFilter,
    searchQuery,
    statusFilter,
    typeFilter,
  ]);

  return (
    <div className="space-y-6">
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MotionMetricCard
          title="Scheduled"
          value={numberFormatter.format(summary.scheduled)}
          subtitle={`${numberFormatter.format(summary.inProgress)} in progress / ${numberFormatter.format(summary.completed)} completed`}
        />
        <MotionMetricCard
          title="Failed Items"
          value={numberFormatter.format(summary.failedItems)}
          subtitle="Across mock inspection records"
          tone="red"
          delay={0.04}
        />
        <MotionMetricCard
          title="Reinspections"
          value={numberFormatter.format(summary.reinspections)}
          subtitle="Units needing follow-up review"
          tone="amber"
          delay={0.08}
        />
        <MotionMetricCard
          title="Blocker Findings"
          value={numberFormatter.format(summary.blockers)}
          subtitle="Move-in readiness blockers"
          tone="amber"
          delay={0.12}
        />
      </section>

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
                placeholder="Search inspection, building, unit, inspector, or layout"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Status</span>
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

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Inspection type
            </span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {typeOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Location</span>
            <select
              value={locationFilter}
              onChange={(event) =>
                setLocationFilter(event.target.value as LocationFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {locationOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Housing area
            </span>
            <select
              value={housingAreaFilter}
              onChange={(event) =>
                setHousingAreaFilter(event.target.value as HousingAreaFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {housingAreaOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Blockers
            </span>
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

      <MotionSection
        padding="p-6"
        eyebrow="Inspection Queue"
        title={`${numberFormatter.format(filteredInspections.length)} matching inspections`}
        actions={
          <QuickActionLink
            href="/inspections/new"
            className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            New inspection
          </QuickActionLink>
        }
      >
        {filteredInspections.length === 0 ? (
          <EmptyState
            title="No inspections found"
            description="No mock inspections match the current filters. Reset the filters or start a new inspection from verified inventory."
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
                  href="/inspections/new"
                  className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  New inspection
                </Link>
              </>
            }
          />
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            {filteredInspections.map((inspection, index) => (
              <FadeIn key={inspection.id} delay={Math.min(index, 8) * 0.03}>
                <Link
                  href={`/inspections/${inspection.id}`}
                  className="block rounded-2xl border border-slate-800 bg-slate-950 p-5 transition-colors duration-150 hover:border-cyan-500/30"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-cyan-400">
                        {inspection.inspectionType}
                      </p>
                      <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-100">
                        {inspection.buildingName} / {inspection.unitIdentifier}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {inspection.location} / {inspection.housingArea}
                      </p>
                    </div>
                    <StatusPill tone={getInspectionStatusTone(inspection.status)}>
                      {inspection.status}
                    </StatusPill>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                      <p className="text-xs text-slate-500">Inspector</p>
                      <p className="mt-1 text-sm font-semibold text-slate-200">
                        {inspection.inspectorName}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                      <p className="text-xs text-slate-500">Failed</p>
                      <p className="mt-1 text-sm font-semibold text-red-300">
                        {inspection.failedItemCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                      <p className="text-xs text-slate-500">Blockers</p>
                      <p className="mt-1 text-sm font-semibold text-amber-300">
                        {inspection.blockerCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                      <p className="text-xs text-slate-500">Updated</p>
                      <p className="mt-1 text-sm font-semibold text-slate-200">
                        {inspection.lastUpdated}
                      </p>
                    </div>
                  </div>
                </Link>
              </FadeIn>
            ))}
          </div>
        )}
      </MotionSection>
    </div>
  );
}
