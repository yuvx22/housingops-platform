"use client";

import { useState } from "react";

import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import ProgressRing from "@/components/ui/ProgressRing";
import StatusPill from "@/components/ui/StatusPill";
import {
  getImportedBedroomOrBedSpaceCount,
  getImportedBuildings,
  getImportedCommonSpaceCount,
  getImportedFloorPlanCodes,
  getImportedFloorPlanDistribution,
  getImportedFloorPlanSummaries,
  getImportedFloors,
  getImportedLocations,
  getImportedPhysicalUnitCount,
  getImportedPhysicalUnits,
  getImportedUnitTypes,
  getSanitizedInventorySample,
  getValidatedSanitizedInventorySample,
} from "@/core/inventory/import/queries";
import type { SanitizedFloorPlanCode } from "@/core/inventory/import/types";

import FloorPlanDonut from "./FloorPlanDonut";
import InventorySummaryCard from "./InventorySummaryCard";

type ViewMode = "Cards" | "Table";
type FilterKey =
  | "location"
  | "housingType"
  | "floorPlan"
  | "building"
  | "floor"
  | "unit";

const numberFormatter = new Intl.NumberFormat("en-US");
const filterLabels: Record<FilterKey, string> = {
  location: "Location",
  housingType: "Housing type",
  floorPlan: "Floor plan",
  building: "Building",
  floor: "Floor",
  unit: "Unit",
};
const donutColors = [
  "#06b6d4",
  "#22c55e",
  "#f59e0b",
  "#a78bfa",
  "#f97316",
  "#38bdf8",
  "#e879f9",
  "#14b8a6",
];

function moveFilter(filters: FilterKey[], key: FilterKey, direction: -1 | 1) {
  const currentIndex = filters.indexOf(key);
  const nextIndex = currentIndex + direction;

  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= filters.length) {
    return filters;
  }

  const nextFilters = [...filters];
  const [moved] = nextFilters.splice(currentIndex, 1);
  nextFilters.splice(nextIndex, 0, moved);

  return nextFilters;
}

function uniqueOptions(options: string[]) {
  return Array.from(new Set(options)).sort((first, second) =>
    first.localeCompare(second),
  );
}

export default function InventoryImportExplorer() {
  const records = getSanitizedInventorySample();
  const validation = getValidatedSanitizedInventorySample();
  const importedUnits = getImportedPhysicalUnits(records);
  const floorPlanSummaries = getImportedFloorPlanSummaries(records);

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("Cards");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [selectedHousingType, setSelectedHousingType] = useState("All");
  const [selectedFloorPlan, setSelectedFloorPlan] = useState("All");
  const [selectedBuilding, setSelectedBuilding] = useState("All");
  const [selectedFloor, setSelectedFloor] = useState("All");
  const [selectedUnit, setSelectedUnit] = useState("All");
  const [filterOrder, setFilterOrder] = useState<FilterKey[]>([
    "location",
    "housingType",
    "floorPlan",
    "building",
    "floor",
    "unit",
  ]);
  const [selectedDetailPlan, setSelectedDetailPlan] =
    useState<SanitizedFloorPlanCode>(
      floorPlanSummaries[0]?.floorPlanCode ?? "Custom",
    );

  const locations = getImportedLocations(records);
  const unitTypes = getImportedUnitTypes(records);
  const floorPlans = getImportedFloorPlanCodes(records);
  const buildings = getImportedBuildings(records);
  const floors = getImportedFloors(records);
  const units = importedUnits.map((unit) => unit.physicalUnit);
  const distribution = getImportedFloorPlanDistribution(records);
  const totalRecords = records.length;
  const physicalUnitCount = getImportedPhysicalUnitCount(records);
  const bedSpaceCount = getImportedBedroomOrBedSpaceCount(records);
  const commonSpaceCount = getImportedCommonSpaceCount(records);
  const validationPercent =
    totalRecords === 0
      ? 0
      : Math.round((validation.validRecords.length / totalRecords) * 100);
  const structuralCoveragePercent =
    physicalUnitCount === 0
      ? 0
      : Math.round((bedSpaceCount / physicalUnitCount) * 100);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredUnits = importedUnits.filter((unit) => {
    const searchableText = [
      unit.location,
      unit.building,
      unit.floor,
      unit.physicalUnit,
      unit.floorPlanCode,
      unit.unitType,
      unit.bathroomArrangement,
      ...unit.bedroomOrBedSpaces,
      ...unit.commonSpaces,
    ]
      .join(" ")
      .toLowerCase();

    return (
      (normalizedSearch.length === 0 ||
        searchableText.includes(normalizedSearch)) &&
      (selectedLocation === "All" || unit.location === selectedLocation) &&
      (selectedHousingType === "All" || unit.unitType === selectedHousingType) &&
      (selectedFloorPlan === "All" || unit.floorPlanCode === selectedFloorPlan) &&
      (selectedBuilding === "All" || unit.building === selectedBuilding) &&
      (selectedFloor === "All" || unit.floor === selectedFloor) &&
      (selectedUnit === "All" || unit.physicalUnit === selectedUnit)
    );
  });

  const selectedPlanSummary =
    floorPlanSummaries.find(
      (summary) => summary.floorPlanCode === selectedDetailPlan,
    ) ?? floorPlanSummaries[0];
  const selectedPlanUnits = importedUnits.filter(
    (unit) => unit.floorPlanCode === selectedPlanSummary?.floorPlanCode,
  );

  function renderFilter(key: FilterKey) {
    const optionsByKey: Record<FilterKey, string[]> = {
      location: uniqueOptions(locations),
      housingType: uniqueOptions(unitTypes),
      floorPlan: uniqueOptions(floorPlans),
      building: uniqueOptions(buildings),
      floor: uniqueOptions(floors),
      unit: uniqueOptions(units),
    };
    const valuesByKey: Record<FilterKey, string> = {
      location: selectedLocation,
      housingType: selectedHousingType,
      floorPlan: selectedFloorPlan,
      building: selectedBuilding,
      floor: selectedFloor,
      unit: selectedUnit,
    };
    const settersByKey: Record<FilterKey, (value: string) => void> = {
      location: setSelectedLocation,
      housingType: setSelectedHousingType,
      floorPlan: setSelectedFloorPlan,
      building: setSelectedBuilding,
      floor: setSelectedFloor,
      unit: setSelectedUnit,
    };

    return (
      <label key={key} className="block">
        <span className="text-sm font-medium text-slate-300">
          {filterLabels[key]}
        </span>
        <select
          value={valuesByKey[key]}
          onChange={(event) => settersByKey[key](event.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
        >
          <option value="All">All</option>
          {optionsByKey[key].map((option) => (
            <option key={`${key}-${option}`} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <GlassCard as="section" glow="cyan" padding="p-5" className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm font-medium text-cyan-300">
            Inventory & Floor Plans
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
            Sanitized structural import explorer
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            Review physical units, bed spaces, shared bathrooms, common spaces,
            and floor-plan codes from a PII-free sample before any real import
            mapping is connected.
          </p>
        </div>

        <div className="flex rounded-lg border border-slate-700 bg-slate-900 p-1">
          {(["Cards", "Table"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                viewMode === mode
                  ? "bg-cyan-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <InventorySummaryCard
          label="Physical Units"
          value={numberFormatter.format(physicalUnitCount)}
          helper="Unique structural unit records"
        />
        <InventorySummaryCard
          label="Bed Spaces"
          value={numberFormatter.format(bedSpaceCount)}
          helper="Bedroom or bed-space rows"
        />
        <InventorySummaryCard
          label="Common Spaces"
          value={numberFormatter.format(commonSpaceCount)}
          helper="Distinct structural common areas"
        />
        <InventorySummaryCard
          label="Floor Plans"
          value={numberFormatter.format(floorPlanSummaries.length)}
          helper="Codes found in sanitized sample"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <GlassCard padding="p-5">
          <div className="flex items-center gap-4">
            <ProgressRing value={validationPercent} size={96} strokeWidth={9} tone="cyan" />
            <div>
              <p className="text-sm font-medium text-slate-400">Import Validation</p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {validation.validRecords.length} of {totalRecords} sanitized records pass structural checks
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-5" delay={0.05}>
          <div className="flex items-center gap-4">
            <ProgressRing value={structuralCoveragePercent} size={96} strokeWidth={9} tone="cyan" />
            <div>
              <p className="text-sm font-medium text-slate-400">Bed-Space Coverage</p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Bedroom or bed-space rows compared with physical units
              </p>
            </div>
          </div>
        </GlassCard>
        <FloorPlanDonut
          segments={distribution.map((summary, index) => ({
            label: summary.floorPlanCode,
            value: summary.physicalUnitCount,
            color: donutColors[index % donutColors.length],
          }))}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <GlassCard padding="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-400">Filters</p>
              <p className="mt-1 text-sm text-slate-500">
                Use the arrows to set the order filters appear in.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedLocation("All");
                setSelectedHousingType("All");
                setSelectedFloorPlan("All");
                setSelectedBuilding("All");
                setSelectedFloor("All");
                setSelectedUnit("All");
              }}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
            >
              Reset
            </button>
          </div>

          <label className="mt-4 block">
            <span className="text-sm font-medium text-slate-300">Search</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search unit, building, floor plan, or space"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {filterOrder.map((key) => renderFilter(key))}
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm font-medium text-slate-300">Filter order</p>
            <div className="mt-3 grid gap-2">
              {filterOrder.map((key, index) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2"
                >
                  <span className="text-sm text-slate-300">
                    {index + 1}. {filterLabels[key]}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setFilterOrder((current) => moveFilter(current, key, -1))
                      }
                      disabled={index === 0}
                      className="rounded-md border border-slate-700 px-2 py-1 text-xs font-medium text-slate-300 enabled:hover:bg-slate-800 disabled:opacity-40"
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFilterOrder((current) => moveFilter(current, key, 1))
                      }
                      disabled={index === filterOrder.length - 1}
                      className="rounded-md border border-slate-700 px-2 py-1 text-xs font-medium text-slate-300 enabled:hover:bg-slate-800 disabled:opacity-40"
                    >
                      Down
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </GlassCard>

        <GlassCard padding="p-5" delay={0.05}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-400">
                Floor-plan detail
              </p>
              <h3 className="mt-2 text-xl font-semibold text-slate-100">
                {selectedPlanSummary?.floorPlanCode ?? "No floor plan selected"}
              </h3>
            </div>
            <select
              value={selectedDetailPlan}
              onChange={(event) =>
                setSelectedDetailPlan(event.target.value as SanitizedFloorPlanCode)
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
            >
              {floorPlanSummaries.map((summary) => (
                <option key={summary.floorPlanCode} value={summary.floorPlanCode}>
                  {summary.floorPlanCode}
                </option>
              ))}
            </select>
          </div>

          {selectedPlanSummary ? (
            <div className="mt-5 grid gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Physical units</p>
                  <p className="mt-2 text-2xl font-bold text-slate-100">
                    {selectedPlanSummary.physicalUnitCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <p className="text-sm text-slate-500">Bed spaces</p>
                  <p className="mt-2 text-2xl font-bold text-slate-100">
                    {selectedPlanSummary.bedroomOrBedSpaceCount}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm font-medium text-slate-300">
                  Buildings using this floor plan
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedPlanSummary.buildings.map((building) => (
                    <span
                      key={building}
                      className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200"
                    >
                      {building}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-sm font-medium text-slate-300">
                  Inspection-space preview
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {Array.from(
                    new Set(
                      selectedPlanUnits.flatMap((unit) => unit.inspectableSpaces),
                    ),
                  ).map((space) => (
                    <span
                      key={space}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-300"
                    >
                      {space}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </GlassCard>
      </div>

      <GlassCard padding="p-5" delay={0.1}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400">
              Sanitized records
            </p>
            <h3 className="mt-2 text-xl font-semibold text-slate-100">
              {filteredUnits.length} physical units in view
            </h3>
          </div>
          {validation.issues.length > 0 ? (
            <StatusPill tone="amber">
              {validation.issues.length} validation issue(s)
            </StatusPill>
          ) : (
            <StatusPill tone="cyan">Structural sample passes validation</StatusPill>
          )}
        </div>

        {filteredUnits.length === 0 ? (
          <EmptyState
            className="mt-5"
            title="No sanitized records found"
            description="No sample units match the current filters. Reset the filters to return to the full sanitized sample."
          />
        ) : viewMode === "Cards" ? (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {filteredUnits.map((unit) => (
              <div
                key={unit.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-lg font-semibold text-slate-100">
                      {unit.physicalUnit}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {unit.location} / {unit.building} / {unit.floor}
                    </p>
                  </div>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200">
                    {unit.floorPlanCode}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase text-slate-600">Type</p>
                    <p className="mt-1 text-sm text-slate-300">{unit.unitType}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-slate-600">Bathroom</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {unit.bathroomArrangement}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-slate-600">Bed spaces</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {unit.bedroomOrBedSpaces.length > 0
                        ? unit.bedroomOrBedSpaces.join(", ")
                        : "None"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-slate-600">
                      Shared group
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      {unit.sharedSuiteId ?? unit.sharedBathGroupId ?? "None"}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs uppercase text-slate-600">
                    Common spaces
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unit.commonSpaces.map((space) => (
                      <span
                        key={space}
                        className="rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
                      >
                        {space}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3">Unit</th>
                  <th className="whitespace-nowrap px-3 py-3">Building</th>
                  <th className="whitespace-nowrap px-3 py-3">Floor</th>
                  <th className="whitespace-nowrap px-3 py-3">Plan</th>
                  <th className="whitespace-nowrap px-3 py-3">Type</th>
                  <th className="whitespace-nowrap px-3 py-3">Bed spaces</th>
                  <th className="whitespace-nowrap px-3 py-3">Bathroom</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredUnits.map((unit) => (
                  <tr key={unit.id} className="text-slate-300">
                    <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-100">
                      {unit.physicalUnit}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {unit.building}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{unit.floor}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {unit.floorPlanCode}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {unit.unitType}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {unit.bedroomOrBedSpaces.length}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {unit.bathroomArrangement}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </GlassCard>
  );
}
