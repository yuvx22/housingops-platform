"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";

import VerifiedInventorySelector from "@/components/inventory/VerifiedInventorySelector";
import ActionDock from "@/components/ui/ActionDock";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import {
  getVerifiedInventoryBuildingById,
  getVerifiedInventorySelection,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import {
  getInspectionTemplate,
  inspectionTypes,
  type InspectionIssueCategory,
  type InspectionTemplateSpace,
  type InspectionType,
} from "@/data/inspections";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { summarizeInspection } from "@/lib/actions/inspection-summary";
import { saveInspection } from "@/lib/actions/inspections";
import {
  allSpacesReviewed,
  buildExceptionDraft,
  collectExceptions,
  getDraftProgress,
  setExceptionNote,
  toggleException,
  toSaveResponses,
  type ExceptionInspectionDraft,
} from "@/lib/inspection/exceptionDraft";
import { TODAY } from "@/lib/today";

import AiNotesAssistant, { type ApprovedAiDraftItem } from "./AiNotesAssistant";
import ExceptionInspectionFlow from "./ExceptionInspectionFlow";

function pickTargetItemLabel(category: InspectionIssueCategory | ""): string {
  if (category === "Cleaning") return "Cleanliness";
  if (
    category === "Plumbing" ||
    category === "Appliance" ||
    category === "Maintenance" ||
    category === "Furniture"
  ) {
    return "Fixtures and equipment";
  }
  return "Visible damage";
}

type InspectionFormState = {
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  inspectionType: InspectionType | "";
  inspectionDate: string;
};

const initialFormState: InspectionFormState = {
  location: "",
  buildingId: "",
  unitId: "",
  inspectionType: "",
  inspectionDate: TODAY,
};

type InventoryPrefill = {
  buildingId?: string;
  unitId?: string;
  reinspectionOfId?: string;
};

type CurrentUser = {
  name: string;
  roleLabel: string;
};

function getRequiredFieldErrors(
  formState: InspectionFormState,
  currentUser: CurrentUser | null,
  draft: ExceptionInspectionDraft,
) {
  const errors: string[] = [];

  if (!currentUser) errors.push("You must be signed in to submit an inspection.");
  if (!formState.location) errors.push("Location is required.");
  if (!formState.buildingId) errors.push("Building is required.");
  if (!formState.unitId) errors.push("Unit or room is required.");
  if (!formState.inspectionType) errors.push("Inspection type is required.");
  if (!formState.inspectionDate) errors.push("Inspection date is required.");
  // Section 3's single submission gate: the RA must confirm every listed
  // space was reviewed before a finalized inspection can be submitted.
  if (formState.unitId && !allSpacesReviewed(draft)) {
    errors.push("Confirm all listed spaces are reviewed before submitting.");
  }

  return errors;
}

// Populated by the server page only for a Blueprint demo environment
// (Sprint 23, Section 9) -- Bayview's own inventory is baked into the
// client bundle at build time (data/inventory-selection.ts), but a demo
// environment is generated at RUNTIME, so its selection tree has to be
// computed server-side and handed down as plain props instead. When this
// prop is absent, every code path below is byte-for-byte what it was
// before this sprint.
type EnvironmentUnitsSource = {
  locations: UnitLocation[];
  buildings: UnitBuilding[];
  unitsByBuildingId: Record<string, UnitDetail[]>;
  templatesByUnitId: Record<string, InspectionTemplateSpace[]>;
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

function resolveTemplate(environmentUnits: EnvironmentUnitsSource | undefined, unit: UnitDetail | undefined) {
  if (!unit) return [];
  if (environmentUnits) return environmentUnits.templatesByUnitId[unit.id] ?? [];
  return getInspectionTemplate(unit);
}

function getInitialFormState(environmentUnits: EnvironmentUnitsSource | undefined, prefill?: InventoryPrefill): InspectionFormState {
  const building = resolveBuilding(environmentUnits, prefill?.buildingId);
  const unit = resolveUnit(environmentUnits, building, prefill?.unitId ?? "");

  return {
    ...initialFormState,
    location: building?.location ?? "",
    buildingId: building?.id ?? "",
    unitId: unit?.id ?? "",
  };
}

export default function NewInspectionForm({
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
  const [formState, setFormState] =
    useState<InspectionFormState>(() => getInitialFormState(environmentUnits, prefill));
  const [draft, setDraft] = useState<ExceptionInspectionDraft>(() => {
    const building = resolveBuilding(environmentUnits, prefill?.buildingId);
    const unit = resolveUnit(environmentUnits, building, prefill?.unitId ?? "");

    return buildExceptionDraft(unit ? resolveTemplate(environmentUnits, unit) : []);
  });
  const [submitted, setSubmitted] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [existingInspectionId, setExistingInspectionId] = useState<string | undefined>();
  const [savedStatus, setSavedStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [aiAppliedItemIds, setAiAppliedItemIds] = useState<string[]>([]);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  // True once the RA has actually touched the draft (marked/removed an
  // exception, typed or dictated a note, or marked a space reviewed) --
  // distinct from the empty draft freshly built on unit selection, so
  // opening the form never silently creates a database row on its own.
  const [hasDraftActivity, setHasDraftActivity] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [summaryProvider, setSummaryProvider] = useState<string | null>(null);
  const [summaryUsedFallback, setSummaryUsedFallback] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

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
  const {
    locations,
    buildings,
    units,
    selectedBuilding,
    selectedUnit,
  } = inventorySelection;

  const inspectionTemplate = useMemo(
    () => resolveTemplate(environmentUnits, selectedUnit),
    [environmentUnits, selectedUnit],
  );

  const progress = getDraftProgress(draft);
  const validationErrors = getRequiredFieldErrors(formState, currentUser, draft);

  function updateForm(updates: Partial<InspectionFormState>) {
    setFormState((current) => ({ ...current, ...updates }));
    setSubmitted(false);
    setDraftSaved(false);
  }

  function selectLocation(location: UnitLocation | "") {
    updateForm({
      location,
      buildingId: "",
      unitId: "",
    });
    setDraft(buildExceptionDraft([]));
    setAiAppliedItemIds([]);
    setHasDraftActivity(false);
  }

  function selectBuilding(buildingId: string) {
    updateForm({
      buildingId,
      unitId: "",
    });
    setDraft(buildExceptionDraft([]));
    setAiAppliedItemIds([]);
    setHasDraftActivity(false);
  }

  function selectUnit(unitId: string) {
    const unit = units.find((candidate) => candidate.id === unitId);
    const template = resolveTemplate(environmentUnits, unit);

    updateForm({ unitId });
    setDraft(buildExceptionDraft(template));
    setAiAppliedItemIds([]);
    setHasDraftActivity(false);
  }

  function applyAiDraftItems(draftItems: ApprovedAiDraftItem[]) {
    const appliedIds: string[] = [];

    setDraft((current) => {
      let next = current;

      for (const draftItem of draftItems) {
        const space = inspectionTemplate.find((candidate) => candidate.name === draftItem.space);
        if (!space) continue;

        const targetLabel = pickTargetItemLabel(draftItem.category);
        const targetItem = space.items.find((item) => item.label === targetLabel) ?? space.items[0];
        if (!targetItem) continue;

        const existing = next.spaces
          .find((candidate) => candidate.id === space.id)
          ?.items.find((candidate) => candidate.id === targetItem.id);
        if (!existing?.hasException) {
          next = toggleException(next, space.id, targetItem.id);
        }
        next = setExceptionNote(next, space.id, targetItem.id, draftItem.notes, "typed");
        appliedIds.push(targetItem.id);
      }

      return next;
    });

    if (appliedIds.length > 0) {
      setAiAppliedItemIds((current) => Array.from(new Set([...current, ...appliedIds])));
      setHasDraftActivity(true);
    }
    setDraftSaved(false);
    setSubmitted(false);
  }

  function updateDraft(updater: (current: ExceptionInspectionDraft) => ExceptionInspectionDraft) {
    setDraft(updater);
    setDraftSaved(false);
    setSubmitted(false);
    setHasDraftActivity(true);
  }

  function saveDraft() {
    if (!selectedBuilding || !selectedUnit) {
      setShowValidation(true);
      return;
    }

    startTransition(async () => {
      const result = await saveInspection({
        existingInspectionId,
        buildingId: selectedBuilding.id,
        unitId: selectedUnit.id,
        inspectionType: formState.inspectionType,
        inspectionDate: formState.inspectionDate,
        reinspectionOfId: prefill?.reinspectionOfId,
        responses: toSaveResponses(draft),
        finalize: false,
        allSpacesReviewed: allSpacesReviewed(draft),
        aiDraftAppliedItemIds: aiAppliedItemIds,
      });

      if ("error" in result) {
        setSaveError(result.error);
        return;
      }

      setSaveError(null);
      setExistingInspectionId(result.inspectionId);
      setDraftSaved(true);
      setSubmitted(false);
    });
  }

  function submitInspection() {
    setShowValidation(true);

    if (validationErrors.length > 0 || !selectedBuilding || !selectedUnit) {
      return;
    }

    startTransition(async () => {
      const result = await saveInspection({
        existingInspectionId,
        buildingId: selectedBuilding.id,
        unitId: selectedUnit.id,
        inspectionType: formState.inspectionType,
        inspectionDate: formState.inspectionDate,
        reinspectionOfId: prefill?.reinspectionOfId,
        responses: toSaveResponses(draft),
        finalize: true,
        allSpacesReviewed: allSpacesReviewed(draft),
        aiDraftAppliedItemIds: aiAppliedItemIds,
      });

      if ("error" in result) {
        setSaveError(result.error);
        return;
      }

      setSaveError(null);
      setExistingInspectionId(result.inspectionId);
      setSavedStatus(result.status);
      setDraftSaved(false);
      setSubmitted(true);

      // Runs after the inspection is already durably saved above — an AI
      // failure, rate limit, or validation rejection here can never block
      // or alter the saved record itself (Section 16).
      setSummary(null);
      setSummaryError(null);
      const summaryResult = await summarizeInspection({
        unitIdentifier: selectedUnit.identifier,
        buildingName: selectedBuilding.name,
        inspectionType: formState.inspectionType,
        exceptions: collectExceptions(draft).map((entry) => ({
          spaceName: entry.spaceName,
          itemLabel: entry.itemLabel,
          note: entry.note,
        })),
      });

      if ("error" in summaryResult) {
        setSummaryError(summaryResult.error);
        return;
      }

      setSummary(summaryResult.summary);
      setSummaryProvider(summaryResult.provider);
      setSummaryUsedFallback(summaryResult.usedFallback);
    });
  }

  // Debounced autosave (Section 20): reuses the existing draft-save
  // mechanism above rather than a separate persistence path, so a phone
  // lock, accidental navigation, or network hiccup can't lose a walkthrough
  // in progress. Waits for a pause in activity rather than saving on every
  // keystroke/tap to avoid excessive undebounced writes. Note: this
  // protects recorded exceptions/notes durably in the database as the RA
  // works, but does not (this sprint) restore an in-progress draft into the
  // form automatically after a hard refresh -- see the Sprint 24 report.
  useEffect(() => {
    if (!hasDraftActivity || submitted || !selectedBuilding || !selectedUnit) return;

    const timeoutId = setTimeout(() => {
      saveDraft();
    }, 2500);

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saveDraft closes over current form/draft state each render; only re-arming the timer on these dependencies is intentional debouncing.
  }, [draft, hasDraftActivity, submitted, selectedBuilding, selectedUnit]);

  function resetWorkflow() {
    setFormState(initialFormState);
    setDraft(buildExceptionDraft([]));
    setHasDraftActivity(false);
    setSubmitted(false);
    setDraftSaved(false);
    setShowValidation(false);
    setExistingInspectionId(undefined);
    setSavedStatus(null);
    setSaveError(null);
    setAiAppliedItemIds([]);
    setSummary(null);
    setSummaryProvider(null);
    setSummaryUsedFallback(false);
    setSummaryError(null);
  }

  if (submitted && selectedBuilding && selectedUnit) {
    return (
      <GlassCard glow="cyan" padding="p-6">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-cyan-400">
          Saved to Database
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
          Inspection submitted
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
          {formState.inspectionType} for {selectedUnit.identifier} in{" "}
          {selectedBuilding.name} was saved as a real inspection record
          (status: {savedStatus}). No resident data was recorded.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Inspector</p>
            <p className="mt-2 font-semibold text-slate-100">
              {currentUser?.name}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Date</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.inspectionDate}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Issues found</p>
            <p className="mt-2 font-semibold text-slate-100">
              {progress.exceptionCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Spaces reviewed</p>
            <p className="mt-2 font-semibold text-slate-100">
              {progress.reviewedSpaces} / {progress.totalSpaces}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-slate-200">Inspection Summary</p>
            {summary ? (
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-400">
                {summaryProvider === "anthropic" && !summaryUsedFallback ? "Anthropic" : "Deterministic"}
              </span>
            ) : null}
          </div>
          {summary ? (
            <p className="mt-2 text-sm leading-6 text-slate-300">{summary}</p>
          ) : summaryError ? (
            <p className="mt-2 text-sm text-amber-300">
              Summary unavailable ({summaryError}) — the inspection itself was still saved.
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Generating summary…</p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {existingInspectionId ? (
            <a
              href={`/inspections/${existingInspectionId}`}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              View inspection
            </a>
          ) : null}
          <button
            type="button"
            onClick={resetWorkflow}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            Start another inspection
          </button>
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
          showBuildingInSummary={false}
        />

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Inspection type
            </span>
            <select
              value={formState.inspectionType}
              onChange={(event) =>
                updateForm({
                  inspectionType: event.target.value as InspectionType | "",
                })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select inspection type</option>
              {inspectionTypes.map((inspectionType) => (
                <option key={inspectionType}>{inspectionType}</option>
              ))}
            </select>
          </label>

          <div className="block">
            <span className="text-sm font-medium text-slate-300">
              Inspector
            </span>
            <div className="mt-2 flex h-[38px] w-full items-center rounded-lg border border-slate-800 bg-slate-900 px-3 text-sm text-slate-300">
              {currentUser ? (
                <>
                  {currentUser.name}
                  <span className="ml-2 text-slate-500">
                    / {currentUser.roleLabel}
                  </span>
                </>
              ) : (
                <span className="text-amber-300">Sign in required</span>
              )}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Inspection date
            </span>
            <input
              type="date"
              value={formState.inspectionDate}
              onChange={(event) =>
                updateForm({ inspectionDate: event.target.value })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
          </label>
        </div>

        {showValidation && validationErrors.length > 0 ? (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm font-semibold text-amber-300">
              Complete required fields before submitting.
            </p>
            <ul className="mt-2 space-y-1 text-sm text-amber-100/80">
              {validationErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </MotionSection>

      {selectedUnit ? (
        <ExceptionInspectionFlow
          unitLabel={selectedUnit.identifier}
          draft={draft}
          onChange={updateDraft}
          aiAppliedItemIds={aiAppliedItemIds}
        />
      ) : (
        <EmptyState
          title="Select a unit to begin"
          description="Select a location, building, and unit to load the space-based inspection template."
        />
      )}

      <MotionSection padding="p-5">
        <button
          type="button"
          onClick={() => setAdvancedOpen((current) => !current)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span>
            <span className="text-sm font-semibold text-slate-200">Advanced: dictate a full narration</span>
            <span className="mt-1 block text-xs text-slate-500">
              Optional. Speak or paste a longer description and let AI draft structured findings for you to
              review before applying — the exception walkthrough above is the fastest path for most inspections.
            </span>
          </span>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        {advancedOpen ? (
          <div className="mt-4">
            <AiNotesAssistant
              buildingId={formState.buildingId}
              unitId={formState.unitId}
              unitLabel={selectedUnit?.identifier ?? ""}
              disabled={!selectedUnit}
              onApply={applyAiDraftItems}
            />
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
                ? "Draft saved to the database."
                : "Choose a unit and fill in inspection items, then save a draft or submit."
        }
      >
        <button
          type="button"
          onClick={saveDraft}
          disabled={isPending}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Save Draft
        </button>
        <button
          type="button"
          onClick={submitInspection}
          disabled={isPending}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Submit Inspection
        </button>
      </ActionDock>
    </div>
  );
}
