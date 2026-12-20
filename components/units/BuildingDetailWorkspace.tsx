"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill from "@/components/ui/StatusPill";
import {
  readinessStatuses,
  workCategories,
  type UnitBuilding,
  type UnitDetail,
  type UnitReadinessStatus,
  type UnitWorkCategory,
} from "@/data/units";

import UnitCard from "./UnitCard";

type BuildingDetailWorkspaceProps = {
  building: UnitBuilding;
  units: UnitDetail[];
};

type StatusFilter = "All statuses" | UnitReadinessStatus;
type FloorFilter = "All floors" | string;
type CategoryFilter = "All categories" | UnitWorkCategory;
type SortOption =
  | "Unit number"
  | "Readiness"
  | "Issue count"
  | "Last inspection";

const statusOptions: StatusFilter[] = [
  "All statuses",
  ...readinessStatuses,
];

const categoryOptions: CategoryFilter[] = ["All categories", ...workCategories];

const sortOptions: SortOption[] = [
  "Unit number",
  "Readiness",
  "Issue count",
  "Last inspection",
];

const readinessSortOrder: Record<UnitReadinessStatus, number> = {
  "Not Inspected": 0,
  "Needs Work": 1,
  "Reinspection Required": 2,
  "Provisionally Ready": 3,
  Ready: 4,
};

function getInspectionSortValue(unit: UnitDetail) {
  if (unit.lastInspectionDate === "Not inspected") {
    return 0;
  }

  return new Date(unit.lastInspectionDate).getTime();
}

export default function BuildingDetailWorkspace({
  building,
  units,
}: BuildingDetailWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [floorFilter, setFloorFilter] = useState<FloorFilter>("All floors");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>("All categories");
  const [sortOption, setSortOption] = useState<SortOption>("Unit number");

  function resetFilters() {
    setSearchQuery("");
    setFloorFilter("All floors");
    setStatusFilter("All statuses");
    setCategoryFilter("All categories");
    setSortOption("Unit number");
  }

  const floorOptions = useMemo(
    () => ["All floors", ...Array.from(new Set(units.map((unit) => unit.floor)))],
    [units],
  );

  const filteredUnits = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return units.filter((unit) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        unit.identifier.toLowerCase().includes(normalizedSearch);
      const matchesFloor =
        floorFilter === "All floors" || unit.floor === floorFilter;
      const matchesStatus =
        statusFilter === "All statuses" ||
        unit.readinessStatus === statusFilter;
      const matchesCategory =
        categoryFilter === "All categories" ||
        unit.workCategory === categoryFilter;

      return matchesSearch && matchesFloor && matchesStatus && matchesCategory;
    });
  }, [categoryFilter, floorFilter, searchQuery, statusFilter, units]);

  const sortedUnits = useMemo(() => {
    return [...filteredUnits].sort((firstUnit, secondUnit) => {
      if (sortOption === "Readiness") {
        return (
          readinessSortOrder[firstUnit.readinessStatus] -
          readinessSortOrder[secondUnit.readinessStatus]
        );
      }

      if (sortOption === "Issue count") {
        return secondUnit.openIssueCount - firstUnit.openIssueCount;
      }

      if (sortOption === "Last inspection") {
        return (
          getInspectionSortValue(secondUnit) -
          getInspectionSortValue(firstUnit)
        );
      }

      return firstUnit.identifier.localeCompare(secondUnit.identifier, "en", {
        numeric: true,
      });
    });
  }, [filteredUnits, sortOption]);

  const floorSections = useMemo(
    () =>
      floorOptions
        .filter((floor) => floor !== "All floors")
        .map((floor) => ({
          floor,
          units: sortedUnits.filter((unit) => unit.floor === floor),
        }))
        .filter((section) => section.units.length > 0),
    [floorOptions, sortedUnits],
  );

  return (
    <div className="space-y-6">
      <GlassCard glow="none" interactive={false} padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Search units
            </span>
            <div className="relative mt-2">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
              />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by unit number"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Floor</span>
            <select
              value={floorFilter}
              onChange={(event) => setFloorFilter(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {floorOptions.map((floor) => (
                <option key={floor}>{floor}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Readiness status
            </span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {statusOptions.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Issue/work category
            </span>
            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as CategoryFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {categoryOptions.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Sort by</span>
            <select
              value={sortOption}
              onChange={(event) =>
                setSortOption(event.target.value as SortOption)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {sortOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
      </GlassCard>

      <section className="space-y-6">
        {floorSections.map((section, sectionIndex) => (
          <MotionSection
            key={section.floor}
            padding="p-5"
            delay={Math.min(sectionIndex, 6) * 0.04}
            eyebrow="Floor Section"
            title={section.floor}
            actions={
              <>
                <StatusPill tone="neutral">
                  {section.units.length} physical
                </StatusPill>
                <StatusPill tone="neutral">
                  {section.units.reduce(
                    (total, unit) => total + unit.roomLabels.length,
                    0,
                  )}{" "}
                  labels
                </StatusPill>
                {building.commonSpaceCount > 0 ? (
                  <StatusPill tone="neutral">Common spaces tracked</StatusPill>
                ) : null}
                {building.sharedRelationshipCount > 0 ? (
                  <StatusPill tone="neutral">Shared relationships</StatusPill>
                ) : null}
              </>
            }
          >
            <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {section.units.map((unit, unitIndex) => (
                <UnitCard
                  key={unit.id}
                  unit={unit}
                  delay={Math.min(unitIndex, 8) * 0.03}
                />
              ))}
            </div>
          </MotionSection>
        ))}

        {sortedUnits.length === 0 ? (
          <EmptyState
            title="No units found"
            description={`No units or rooms in ${building.name} match the current filters. Reset the filters to return to the full building list.`}
            actions={
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                Reset filters
              </button>
            }
          />
        ) : null}
      </section>
    </div>
  );
}
