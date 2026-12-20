"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import GlassCard from "@/components/ui/GlassCard";
import EmptyState from "@/components/ui/EmptyState";
import MotionSection from "@/components/ui/MotionSection";
import type { UnitBuilding, UnitLocation } from "@/data/units";

import BuildingCard from "./BuildingCard";
import UnitSummaryCard from "./UnitSummaryCard";

type UnitsWorkspaceProps = {
  buildings: (UnitBuilding & { unitSearchTerms: string[] })[];
};

type LocationFilter = "All locations" | UnitLocation;
type HousingAreaFilter = "All housing areas" | UnitBuilding["housingArea"];

const numberFormatter = new Intl.NumberFormat("en-US");

export default function UnitsWorkspace({ buildings }: UnitsWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] =
    useState<LocationFilter>("All locations");
  const [housingAreaFilter, setHousingAreaFilter] =
    useState<HousingAreaFilter>("All housing areas");

  function resetFilters() {
    setSearchQuery("");
    setLocationFilter("All locations");
    setHousingAreaFilter("All housing areas");
  }

  // Derived from whichever buildings this environment actually has
  // (Sprint 23) rather than a hardcoded Bayview-specific list -- the same
  // Units workspace has to offer the right filter options for Bayview's
  // "Harborview"/"Crestline Village" locations AND a Blueprint demo
  // environment's own property names.
  const locationOptions = useMemo<LocationFilter[]>(
    () => ["All locations", ...Array.from(new Set(buildings.map((building) => building.location))).sort()],
    [buildings],
  );
  const housingAreaOptions = useMemo<HousingAreaFilter[]>(
    () => ["All housing areas", ...Array.from(new Set(buildings.map((building) => building.housingArea))).sort()],
    [buildings],
  );

  const filteredBuildings = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return buildings.filter((building) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          building.name,
          building.location,
          building.housingType,
          building.housingArea,
          building.buildingType,
          building.campus,
          ...Object.keys(building.floorPlanMix),
          ...building.unitSearchTerms,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));

      const matchesLocation =
        locationFilter === "All locations" ||
        building.location === locationFilter;

      const matchesHousingArea =
        housingAreaFilter === "All housing areas" ||
        building.housingArea === housingAreaFilter;

      return (
        matchesSearch &&
        matchesLocation &&
        matchesHousingArea
      );
    });
  }, [buildings, housingAreaFilter, locationFilter, searchQuery]);

  const summary = useMemo(
    () =>
      filteredBuildings.reduce(
        (totals, building) => ({
          buildings: totals.buildings + 1,
          totalUnits: totals.totalUnits + building.totalUnits,
          standardLabels: totals.standardLabels + building.standardLabelCount,
          commonSpaces: totals.commonSpaces + building.commonSpaceCount,
          sharedLinks:
            totals.sharedLinks + building.sharedRelationshipCount,
          readyUnits: totals.readyUnits + building.readyUnits,
          needsWorkUnits: totals.needsWorkUnits + building.needsWorkUnits,
        }),
        {
          buildings: 0,
          totalUnits: 0,
          standardLabels: 0,
          commonSpaces: 0,
          sharedLinks: 0,
          readyUnits: 0,
          needsWorkUnits: 0,
        },
      ),
    [filteredBuildings],
  );

  return (
    <div className="space-y-6">
      <GlassCard glow="none" interactive={false} padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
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
                placeholder="Search building, unit, room, area, or floor plan"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Campus / location
            </span>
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
        </div>
      </GlassCard>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <UnitSummaryCard
          label="Total Buildings"
          value={numberFormatter.format(summary.buildings)}
          helper="Matching current filters"
        />
        <UnitSummaryCard
          label="Physical Units/Rooms"
          value={numberFormatter.format(summary.totalUnits)}
          helper="Across selected buildings"
        />
        <UnitSummaryCard
          label="Standard Labels"
          value={numberFormatter.format(summary.standardLabels)}
          helper="Bedrooms, rooms, and bed labels"
        />
        <UnitSummaryCard
          label="Common Spaces"
          value={numberFormatter.format(summary.commonSpaces)}
          helper={`${numberFormatter.format(summary.sharedLinks)} shared/suite links`}
        />
      </section>

      <MotionSection
        padding="p-5"
        eyebrow={buildings[0]?.campus ?? "Bayview Housing"}
        title="Verified Inventory Readiness"
        helper="Structural inventory with deterministic mock operations overlay"
      >
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {filteredBuildings.map((building, index) => (
            <BuildingCard
              key={building.id}
              building={building}
              delay={Math.min(index, 8) * 0.03}
            />
          ))}
        </div>

        {filteredBuildings.length === 0 ? (
          <EmptyState
            className="mt-2"
            title="No buildings found"
            description="No verified inventory buildings match the current search and filters. Clear the filters to return to the full housing tree."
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
      </MotionSection>
    </div>
  );
}
