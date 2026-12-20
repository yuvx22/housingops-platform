"use client";

import { useMemo, useState } from "react";

import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { type PillTone } from "@/components/ui/StatusPill";
import type {
  AvailableFloorPlansByBuildingReport,
  BuildingInventoryDetailReport,
  PhysicalInventorySummaryReport,
  RealInventoryAudit,
  StarRezFloorPlanComparisonReport,
} from "@/core/inventory/import/real-inventory-template";

import InventorySummaryCard from "./InventorySummaryCard";

type InventoryVerificationReportsProps = {
  audit: RealInventoryAudit;
  floorPlanReport: AvailableFloorPlansByBuildingReport;
  physicalSummary: PhysicalInventorySummaryReport;
  buildingDetails: BuildingInventoryDetailReport[];
  comparisonReport: StarRezFloorPlanComparisonReport;
};

const numberFormatter = new Intl.NumberFormat("en-US");

const statusTone: Record<string, PillTone> = {
  match: "emerald",
  mismatch: "amber",
  missing_in_internal: "red",
  missing_in_external: "neutral",
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

function compactEntries<T extends string>(record: Partial<Record<T, number>>) {
  return Object.entries(record)
    .filter(([, value]) => Number(value) > 0)
    .sort(([first], [second]) => first.localeCompare(second));
}

export default function InventoryVerificationReports({
  audit,
  floorPlanReport,
  physicalSummary,
  buildingDetails,
  comparisonReport,
}: InventoryVerificationReportsProps) {
  const [selectedBuildingId, setSelectedBuildingId] = useState(
    buildingDetails[0]?.buildingId ?? "",
  );

  const selectedBuilding = useMemo(
    () =>
      buildingDetails.find((building) => building.buildingId === selectedBuildingId) ??
      buildingDetails[0],
    [buildingDetails, selectedBuildingId],
  );

  const acceptedMismatches = comparisonReport.rows.filter(
    (row) => row.status === "mismatch" && row.acceptedMismatchReason,
  );
  const sourceConfidenceTotal =
    audit.sourceConfidenceCounts.buildings.confirmed +
    audit.sourceConfidenceCounts.buildings.needs_review;
  const confirmedPercent =
    sourceConfidenceTotal === 0
      ? 0
      : Math.round(
          (audit.sourceConfidenceCounts.buildings.confirmed / sourceConfidenceTotal) *
            100,
        );

  return (
    <section className="mt-8 space-y-6">
      <GlassCard glow="cyan" padding="p-5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-cyan-300">
              Verified Inventory
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
              Structural verification reports
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
              Safe summary counts from the verified HousingOps inventory. No
              resident, booking, occupancy, source document, or room-space ID
              data is displayed.
            </p>
          </div>
          <StatusPill tone="cyan">{confirmedPercent}% buildings confirmed</StatusPill>
        </div>
      </GlassCard>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <InventorySummaryCard
          label="Buildings"
          value={numberFormatter.format(physicalSummary.totalBuildings)}
          helper={`${numberFormatter.format(physicalSummary.totalFloors)} verified floors`}
        />
        <InventorySummaryCard
          label="Physical Units/Rooms"
          value={numberFormatter.format(physicalSummary.totalPhysicalUnitsOrRooms)}
          helper="Verified structural records"
        />
        <InventorySummaryCard
          label="Standard Labels"
          value={numberFormatter.format(physicalSummary.totalStandardBedroomLabels)}
          helper="Bedrooms, rooms, and bed labels"
        />
        <InventorySummaryCard
          label="Shared Relationships"
          value={numberFormatter.format(physicalSummary.totalSharedRelationships)}
          helper={`${numberFormatter.format(physicalSummary.totalCommonSpaces)} common spaces`}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <MotionSection padding="p-5" eyebrow="Location / Area Breakdown">
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(physicalSummary.totalsByLocation).map(([label, count]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-semibold text-slate-100">
                  {numberFormatter.format(count)}
                </p>
              </div>
            ))}
            {Object.entries(physicalSummary.totalsByHousingArea).map(
              ([label, count]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-100">
                    {numberFormatter.format(count)}
                  </p>
                </div>
              ),
            )}
          </div>
        </MotionSection>

        <MotionSection padding="p-5" delay={0.06} eyebrow="Source Confidence">
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(audit.sourceConfidenceCounts.buildings).map(
              ([label, count]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <p className="text-sm capitalize text-slate-500">
                    {formatLabel(label)}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-slate-100">
                    {numberFormatter.format(count)}
                  </p>
                </div>
              ),
            )}
            {Object.entries(physicalSummary.totalsByBuildingType).map(
              ([label, count]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <p className="text-sm capitalize text-slate-500">
                    {formatLabel(label)}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-slate-100">
                    {numberFormatter.format(count)}
                  </p>
                </div>
              ),
            )}
          </div>
        </MotionSection>
      </section>

      <MotionSection
        padding="p-5"
        eyebrow="Structural Floor Plan Report"
        title="Available floor plans by building"
        helper={`${numberFormatter.format(floorPlanReport.totalRecords)} records / ${numberFormatter.format(floorPlanReport.totalLabels)} labels`}
      >
        <div className="max-h-96 overflow-auto rounded-xl border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-sm">
            <thead className="sticky top-0 bg-slate-950 text-left text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Building</th>
                <th className="px-4 py-3 font-medium">Floor plan / room type</th>
                <th className="px-4 py-3 text-right font-medium">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {floorPlanReport.rows.map((row) => (
                <tr key={`${row.buildingName}-${row.floorPlan}`} className="transition-colors duration-150 hover:bg-slate-900/60">
                  <td className="px-4 py-3 text-slate-200">{row.buildingName}</td>
                  <td className="px-4 py-3 text-slate-400">{row.floorPlan}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-100">
                    {numberFormatter.format(row.count)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MotionSection>

      <MotionSection
        padding="p-5"
        eyebrow="Comparison Report"
        title="External source vs. verified inventory"
        helper={`Difference: ${numberFormatter.format(comparisonReport.totalDifference)}`}
      >
        {acceptedMismatches.length > 0 ? (
          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            {acceptedMismatches.map((row) => (
              <article
                key={`${row.buildingName}-${row.floorPlan}`}
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold text-amber-100">
                      {row.buildingName} / {row.floorPlan}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-amber-100/80">
                      {row.acceptedMismatchReason}
                    </p>
                  </div>
                  <StatusPill tone="amber">accepted</StatusPill>
                </div>
              </article>
            ))}
          </div>
        ) : null}

        <div className="max-h-96 overflow-auto rounded-xl border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-sm">
            <thead className="sticky top-0 bg-slate-950 text-left text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Building</th>
                <th className="px-4 py-3 font-medium">Floor plan</th>
                <th className="px-4 py-3 text-right font-medium">External</th>
                <th className="px-4 py-3 text-right font-medium">Internal</th>
                <th className="px-4 py-3 text-right font-medium">Diff</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {comparisonReport.rows.map((row) => (
                <tr key={`${row.buildingName}-${row.floorPlan}`} className="transition-colors duration-150 hover:bg-slate-900/60">
                  <td className="px-4 py-3 text-slate-200">{row.buildingName}</td>
                  <td className="px-4 py-3 text-slate-400">{row.floorPlan}</td>
                  <td className="px-4 py-3 text-right text-slate-200">
                    {numberFormatter.format(row.starRezCount)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-200">
                    {numberFormatter.format(row.internalVerifiedCount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-100">
                    {numberFormatter.format(row.difference)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill tone={statusTone[row.status] ?? "neutral"}>
                      {formatLabel(row.status)}
                    </StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MotionSection>

      <MotionSection
        padding="p-5"
        eyebrow="Building Detail Selector"
        title="Verified building detail"
        actions={
          <label className="block sm:min-w-80">
            <span className="sr-only">Building</span>
            <select
              value={selectedBuilding?.buildingId ?? ""}
              onChange={(event) => setSelectedBuildingId(event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
            >
              {buildingDetails.map((building) => (
                <option key={building.buildingId} value={building.buildingId}>
                  {building.displayName}
                </option>
              ))}
            </select>
          </label>
        }
      >
        {selectedBuilding ? (
          <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <InventorySummaryCard
                label="Physical Units/Rooms"
                value={numberFormatter.format(
                  selectedBuilding.physicalUnitOrRoomCount,
                )}
                helper={`${numberFormatter.format(selectedBuilding.floorCount)} floors`}
              />
              <InventorySummaryCard
                label="Standard Labels"
                value={numberFormatter.format(
                  selectedBuilding.standardBedroomLabelCount,
                )}
                helper={`${numberFormatter.format(selectedBuilding.commonSpaceCount)} common spaces`}
              />
              <InventorySummaryCard
                label="Shared Relationships"
                value={numberFormatter.format(
                  selectedBuilding.sharedRelationshipCount,
                )}
                helper="Shared bath/suite relationships"
              />
            </div>

            <article className="rounded-xl border border-slate-800 bg-slate-950 p-5">
              <p className="text-sm font-medium text-slate-400">
                {selectedBuilding.displayName}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {selectedBuilding.notes}
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {compactEntries(selectedBuilding.floorPlanLabelTotals).map(
                  ([floorPlan, count]) => (
                    <div
                      key={floorPlan}
                      className="rounded-lg border border-slate-800 bg-slate-900 p-3"
                    >
                      <p className="text-sm text-slate-500">{floorPlan}</p>
                      <p className="mt-1 text-xl font-semibold text-slate-100">
                        {numberFormatter.format(Number(count))}
                      </p>
                    </div>
                  ),
                )}
              </div>

              <div className="mt-5 grid gap-3">
                {selectedBuilding.ignoredStructuralRows.length > 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                    <p className="text-sm font-medium text-slate-300">
                      Ignored structural rows
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {selectedBuilding.ignoredStructuralRows.join(", ")}
                    </p>
                  </div>
                ) : null}
                {selectedBuilding.comparisonNotes.map((note) => (
                  <div
                    key={note}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3"
                  >
                    <p className="text-sm leading-6 text-cyan-100/80">{note}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>
        ) : null}
      </MotionSection>
    </section>
  );
}
