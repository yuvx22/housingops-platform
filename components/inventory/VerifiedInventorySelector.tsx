import DemoDataBadge from "@/components/ui/DemoDataBadge";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";

type VerifiedInventorySelectorProps = {
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  locations: UnitLocation[];
  buildings: UnitBuilding[];
  units: UnitDetail[];
  selectedBuilding?: UnitBuilding;
  selectedUnit?: UnitDetail;
  onLocationChange: (location: UnitLocation | "") => void;
  onBuildingChange: (buildingId: string) => void;
  onUnitChange: (unitId: string) => void;
  showBuildingInSummary?: boolean;
};

type VerifiedUnitSummaryProps = {
  selectedBuilding?: UnitBuilding;
  selectedUnit?: UnitDetail;
  showBuilding?: boolean;
};

export function VerifiedUnitSummary({
  selectedBuilding,
  selectedUnit,
  showBuilding = true,
}: VerifiedUnitSummaryProps) {
  if (!selectedUnit) return null;

  return (
    <div
      className={`mt-5 grid gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4 ${
        showBuilding ? "sm:grid-cols-4" : "sm:grid-cols-3"
      }`}
    >
      {showBuilding && selectedBuilding ? (
        <div>
          <p className="text-sm text-slate-500">Building</p>
          <p className="mt-1 font-semibold text-slate-100">
            {selectedBuilding.name}
          </p>
        </div>
      ) : null}
      <div>
        <p className="text-sm text-slate-500">Unit / room</p>
        <p className="mt-1 font-semibold text-slate-100">
          {selectedUnit.identifier}
        </p>
      </div>
      <div>
        <p className="text-sm text-slate-500">Floor plan / room type</p>
        <p className="mt-1 font-semibold text-cyan-300">
          {selectedUnit.layoutType}
        </p>
      </div>
      <div>
        <p className="text-sm text-slate-500">Room labels</p>
        <p className="mt-1 font-semibold text-slate-100">
          {selectedUnit.roomLabels.join(", ")}
        </p>
      </div>
    </div>
  );
}

export default function VerifiedInventorySelector({
  location,
  buildingId,
  unitId,
  locations,
  buildings,
  units,
  selectedBuilding,
  selectedUnit,
  onLocationChange,
  onBuildingChange,
  onUnitChange,
  showBuildingInSummary = true,
}: VerifiedInventorySelectorProps) {
  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-400">
            Verified structural inventory
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Select a location, building, and unit or room. Floor selection is not
            required for operational workflows.
          </p>
        </div>
        <DemoDataBadge className="w-fit" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <label className="block">
          <span className="text-sm font-medium text-slate-300">Location</span>
          <select
            value={location}
            onChange={(event) =>
              onLocationChange(event.target.value as UnitLocation | "")
            }
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          >
            <option value="">Select location</option>
            {locations.map((availableLocation) => (
              <option key={availableLocation}>{availableLocation}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-300">Building</span>
          <select
            value={buildingId}
            onChange={(event) => onBuildingChange(event.target.value)}
            disabled={!location}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Select building</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name} / {building.housingArea}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-300">
            Unit / room
          </span>
          <select
            value={unitId}
            onChange={(event) => onUnitChange(event.target.value)}
            disabled={!buildingId}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Select unit or room</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.identifier} / {unit.layoutType}
              </option>
            ))}
          </select>
        </label>
      </div>

      <VerifiedUnitSummary
        selectedBuilding={selectedBuilding}
        selectedUnit={selectedUnit}
        showBuilding={showBuildingInSummary}
      />
    </>
  );
}
