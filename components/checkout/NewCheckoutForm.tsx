"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import VerifiedInventorySelector from "@/components/inventory/VerifiedInventorySelector";
import ActionDock from "@/components/ui/ActionDock";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import { checkoutKeyStatuses, type CheckoutKeyStatus } from "@/data/checkout";
import {
  getInventorySpaceNames,
  getVerifiedInventoryBuildingById,
  getVerifiedInventorySelection,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { createCheckoutRecord } from "@/lib/actions/checkout";
import { TODAY } from "@/lib/today";

// Populated by the server page only for a Blueprint demo or Simulation
// environment -- Bayview's own inventory is baked into the client bundle
// at build time (data/inventory-selection.ts), but a generated environment
// exists only in a database, so its selection has to be computed
// server-side and handed down as plain props instead. Mirrors
// components/inspections/NewInspectionForm.tsx's identical pattern exactly
// (Sprint 23, Section 9; extended to Simulation in Phase 3B). When this
// prop is absent, every code path below is byte-for-byte what it was
// before.
type EnvironmentUnitsSource = {
  locations: UnitLocation[];
  buildings: UnitBuilding[];
  unitsByBuildingId: Record<string, UnitDetail[]>;
};

function resolveBuilding(environmentUnits: EnvironmentUnitsSource | undefined, buildingId: string | undefined) {
  if (!buildingId) return undefined;
  if (environmentUnits) return environmentUnits.buildings.find((b) => b.id === buildingId);
  return getVerifiedInventoryBuildingById(buildingId);
}

function resolveUnit(
  environmentUnits: EnvironmentUnitsSource | undefined,
  building: UnitBuilding | undefined,
  unitId: string,
) {
  if (!building) return undefined;
  if (environmentUnits) return (environmentUnits.unitsByBuildingId[building.id] ?? []).find((u) => u.id === unitId);
  return getVerifiedInventoryUnitById(building, unitId);
}

function resolveSpaceNames(environmentUnits: EnvironmentUnitsSource | undefined, unit: UnitDetail | undefined) {
  if (!unit) return [];
  if (environmentUnits) return unit.roomLabels;
  return getInventorySpaceNames(unit);
}

type NewCheckoutFormState = {
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  space: string;
  checkoutDate: string;
  keyStatus: CheckoutKeyStatus | "";
  trashPresent: boolean;
  damageNoted: boolean;
  furnitureConcern: boolean;
  followUpNeeded: boolean;
  notes: string;
};

const initialFormState: NewCheckoutFormState = {
  location: "",
  buildingId: "",
  unitId: "",
  space: "",
  checkoutDate: TODAY,
  keyStatus: "",
  trashPresent: false,
  damageNoted: false,
  furnitureConcern: false,
  followUpNeeded: false,
  notes: "",
};

type InventoryPrefill = {
  buildingId?: string;
  unitId?: string;
  sourceInspectionId?: string;
};

type CurrentUser = {
  name: string;
  roleLabel: string;
};

function getInitialFormState(environmentUnits: EnvironmentUnitsSource | undefined, prefill?: InventoryPrefill): NewCheckoutFormState {
  const building = resolveBuilding(environmentUnits, prefill?.buildingId);
  const unit = resolveUnit(environmentUnits, building, prefill?.unitId ?? "");
  const spaces = resolveSpaceNames(environmentUnits, unit);

  return {
    ...initialFormState,
    location: building?.location ?? "",
    buildingId: building?.id ?? "",
    unitId: unit?.id ?? "",
    space: spaces[0] ?? "",
  };
}

function getValidationErrors(formState: NewCheckoutFormState, currentUser: CurrentUser | null) {
  const errors: string[] = [];

  if (!currentUser) errors.push("You must be signed in to record a checkout.");
  if (!formState.location) errors.push("Location is required.");
  if (!formState.buildingId) errors.push("Building is required.");
  if (!formState.unitId) errors.push("Unit or room is required.");
  if (!formState.space) errors.push("Space is required.");
  if (!formState.checkoutDate) errors.push("Checkout date is required.");
  if (!formState.keyStatus) errors.push("Key / access status is required.");

  return errors;
}

export default function NewCheckoutForm({
  prefill,
  currentUser,
  buildingNames,
  unitNames,
  environmentUnits,
}: {
  prefill?: InventoryPrefill;
  currentUser: CurrentUser | null;
  buildingNames?: Record<string, string>;
  unitNames?: Record<string, string>;
  environmentUnits?: EnvironmentUnitsSource;
}) {
  const [formState, setFormState] = useState<NewCheckoutFormState>(() => getInitialFormState(environmentUnits, prefill));
  const [showValidation, setShowValidation] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [createdCheckoutId, setCreatedCheckoutId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const inventorySelection = useMemo(() => {
    if (environmentUnits) {
      const building = resolveBuilding(environmentUnits, formState.buildingId);
      const units = building ? (environmentUnits.unitsByBuildingId[building.id] ?? []) : [];
      const unit = units.find((candidate) => candidate.id === formState.unitId);
      return {
        locations: environmentUnits.locations,
        buildings: formState.location
          ? environmentUnits.buildings.filter((b) => b.location === formState.location)
          : [],
        units,
        selectedBuilding: building,
        selectedUnit: unit,
        spaces: resolveSpaceNames(environmentUnits, unit),
      };
    }

    return getVerifiedInventorySelection({
      location: formState.location,
      buildingId: formState.buildingId,
      unitId: formState.unitId,
      buildingNames,
      unitNames,
    });
  }, [environmentUnits, formState.buildingId, formState.location, formState.unitId, buildingNames, unitNames]);
  const { locations, buildings, units, selectedBuilding, selectedUnit, spaces } = inventorySelection;
  const validationErrors = getValidationErrors(formState, currentUser);

  function updateForm(updates: Partial<NewCheckoutFormState>) {
    setFormState((current) => ({ ...current, ...updates }));
    setSubmitted(false);
    setDraftSaved(false);
  }

  function selectLocation(location: UnitLocation | "") {
    updateForm({ location, buildingId: "", unitId: "", space: "" });
  }

  function selectBuilding(buildingId: string) {
    updateForm({ buildingId, unitId: "", space: "" });
  }

  function selectUnit(unitId: string) {
    const unit = units.find((candidate) => candidate.id === unitId);
    const nextSpaces = resolveSpaceNames(environmentUnits, unit);

    updateForm({ unitId, space: nextSpaces[0] ?? "" });
  }

  function saveDraft() {
    setDraftSaved(true);
    setSubmitted(false);
  }

  function submitCheckout() {
    setShowValidation(true);

    if (validationErrors.length > 0 || !selectedBuilding || !selectedUnit || !formState.keyStatus) return;

    startTransition(async () => {
      const result = await createCheckoutRecord({
        buildingId: selectedBuilding.id,
        unitId: selectedUnit.id,
        space: formState.space,
        checkoutDate: formState.checkoutDate,
        keyStatus: formState.keyStatus,
        trashPresent: formState.trashPresent,
        damageNoted: formState.damageNoted,
        furnitureConcern: formState.furnitureConcern,
        followUpNeeded: formState.followUpNeeded,
        notes: formState.notes,
        sourceInspectionId: prefill?.sourceInspectionId,
      });

      if ("error" in result) {
        setSaveError(result.error);
        return;
      }

      setSaveError(null);
      setCreatedCheckoutId(result.checkoutId);
      setDraftSaved(false);
      setSubmitted(true);
    });
  }

  function resetForm() {
    setFormState(initialFormState);
    setShowValidation(false);
    setSubmitted(false);
    setDraftSaved(false);
    setCreatedCheckoutId(null);
    setSaveError(null);
  }

  if (submitted && selectedBuilding && selectedUnit) {
    return (
      <GlassCard glow="cyan" padding="p-6">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-cyan-400">Saved to Database</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">Checkout recorded</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
          A checkout record was saved for {selectedBuilding.name} / {selectedUnit.identifier} /{" "}
          {formState.space}. No resident data was recorded.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Key / access</p>
            <p className="mt-2 font-semibold text-slate-100">{formState.keyStatus}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Trash present</p>
            <p className="mt-2 font-semibold text-slate-100">{formState.trashPresent ? "Yes" : "No"}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Damage noted</p>
            <p className="mt-2 font-semibold text-slate-100">{formState.damageNoted ? "Yes" : "No"}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Follow-up needed</p>
            <p className="mt-2 font-semibold text-slate-100">{formState.followUpNeeded ? "Yes" : "No"}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            Record another checkout
          </button>
          {createdCheckoutId ? (
            <Link
              href={`/checkout/${createdCheckoutId}`}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-center text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              View checkout
            </Link>
          ) : null}
          <Link
            href="/checkout"
            className="rounded-lg border border-slate-700 px-4 py-2 text-center text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Back to Checkout
          </Link>
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      <MotionSection padding="p-5">
        <VerifiedInventorySelector
          location={formState.location}
          buildingId={formState.buildingId}
          unitId={formState.unitId}
          locations={locations}
          buildings={buildings}
          units={units}
          selectedBuilding={selectedBuilding}
          selectedUnit={selectedUnit}
          onLocationChange={selectLocation}
          onBuildingChange={selectBuilding}
          onUnitChange={selectUnit}
        />
      </MotionSection>

      <MotionSection padding="p-5" delay={0.08} eyebrow="Checkout Checklist" title="Condition and access review">
        <div className="grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Space</span>
            <select
              value={formState.space}
              onChange={(event) => updateForm({ space: event.target.value })}
              disabled={!selectedUnit}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Select space</option>
              {spaces.map((space) => (
                <option key={space}>{space}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Checkout date</span>
            <input
              type="date"
              value={formState.checkoutDate}
              onChange={(event) => updateForm({ checkoutDate: event.target.value })}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Key / access returned</span>
            <select
              value={formState.keyStatus}
              onChange={(event) => updateForm({ keyStatus: event.target.value as CheckoutKeyStatus | "" })}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select status</option>
              {checkoutKeyStatuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={formState.trashPresent}
              onChange={(event) => updateForm({ trashPresent: event.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            Trash present
          </label>
          <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={formState.damageNoted}
              onChange={(event) => updateForm({ damageNoted: event.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            Damage noted
          </label>
          <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={formState.furnitureConcern}
              onChange={(event) => updateForm({ furnitureConcern: event.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            Furniture concern
          </label>
          <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={formState.followUpNeeded}
              onChange={(event) => updateForm({ followUpNeeded: event.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            Follow-up needed
          </label>
        </div>

        <div className="mt-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Notes / findings</span>
            <textarea
              value={formState.notes}
              onChange={(event) => updateForm({ notes: event.target.value })}
              placeholder="Describe condition, trash, damage, or follow-up needed — no resident-identifying details"
              rows={3}
              className="mt-2 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>
        </div>

        {showValidation && validationErrors.length > 0 ? (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm font-semibold text-amber-300">Complete required fields before submitting.</p>
            <ul className="mt-2 space-y-1 text-sm text-amber-100/80">
              {validationErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </MotionSection>

      <ActionDock
        message={
          saveError
            ? saveError
            : isPending
              ? "Saving..."
              : draftSaved
                ? "Draft kept locally for this session (not saved to the database)."
                : "Submitting saves a real checkout record, then you can hand it off to inspection."
        }
      >
        <button
          type="button"
          onClick={saveDraft}
          disabled={isPending}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Save as local draft
        </button>
        <button
          type="button"
          onClick={submitCheckout}
          disabled={isPending}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Submit checkout
        </button>
      </ActionDock>
    </div>
  );
}
