"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import VerifiedInventorySelector from "@/components/inventory/VerifiedInventorySelector";
import ActionDock from "@/components/ui/ActionDock";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import {
  getInventorySpaceNames,
  getVerifiedInventoryBuildingById,
  getVerifiedInventorySelection,
  getVerifiedInventoryUnitById,
  resolveSpaceDisplayName,
} from "@/data/inventory-selection";
import {
  issueAssignedTeams,
  issueCategories,
  issuePriorities,
  type IssueAssignedTeam,
  type IssueCategory,
  type IssuePriority,
} from "@/data/issues";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { uploadAttachment } from "@/lib/actions/attachments";
import { createIssue } from "@/lib/actions/issues";

// Mirrors components/checkout/NewCheckoutForm.tsx's identical pattern --
// see that file's comment for the full rationale.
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

type NewIssueFormState = {
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  space: string;
  category: IssueCategory | "";
  priority: IssuePriority | "";
  assignedTeam: IssueAssignedTeam | "";
  title: string;
  description: string;
  moveInBlocker: boolean;
};

const initialFormState: NewIssueFormState = {
  location: "",
  buildingId: "",
  unitId: "",
  space: "",
  category: "",
  priority: "",
  assignedTeam: "",
  title: "",
  description: "",
  moveInBlocker: false,
};

type InventoryPrefill = {
  buildingId?: string;
  unitId?: string;
  sourceInspectionId?: string;
  sourceInspectionItemId?: string;
  space?: string;
  category?: IssueCategory | "";
  priority?: IssuePriority;
  title?: string;
  description?: string;
  moveInBlocker?: boolean;
};

type SourceBanner = {
  inspectionId: string;
  inspectionType: string;
  scheduledDate: string;
  unitIdentifier: string;
  spaceName: string;
  label: string;
};

type CurrentUser = {
  name: string;
  roleLabel: string;
};

function getInitialFormState(environmentUnits: EnvironmentUnitsSource | undefined, prefill?: InventoryPrefill): NewIssueFormState {
  const building = resolveBuilding(environmentUnits, prefill?.buildingId);
  const unit = resolveUnit(environmentUnits, building, prefill?.unitId ?? "");
  const spaces = resolveSpaceNames(environmentUnits, unit);
  const resolvedSpace = prefill?.space ? resolveSpaceDisplayName(prefill.space, spaces) : undefined;
  const space = resolvedSpace && spaces.includes(resolvedSpace) ? resolvedSpace : (spaces[0] ?? "");

  return {
    ...initialFormState,
    location: building?.location ?? "",
    buildingId: building?.id ?? "",
    unitId: unit?.id ?? "",
    space,
    category: prefill?.category ?? "",
    priority: prefill?.priority ?? "",
    title: prefill?.title ?? "",
    description: prefill?.description ?? "",
    moveInBlocker: prefill?.moveInBlocker ?? false,
  };
}

function getValidationErrors(formState: NewIssueFormState, currentUser: CurrentUser | null) {
  const errors: string[] = [];

  if (!currentUser) errors.push("You must be signed in to log an issue.");
  if (!formState.location) errors.push("Location is required.");
  if (!formState.buildingId) errors.push("Building is required.");
  if (!formState.unitId) errors.push("Unit or room is required.");
  if (!formState.space) errors.push("Space is required.");
  if (!formState.category) errors.push("Category is required.");
  if (!formState.priority) errors.push("Priority is required.");
  if (!formState.assignedTeam) errors.push("Assigned team is required.");
  if (!formState.title.trim()) errors.push("Issue title is required.");
  if (!formState.description.trim()) errors.push("Description is required.");

  return errors;
}

export default function NewIssueForm({
  prefill,
  sourceBanner,
  currentUser,
  buildingNames,
  unitNames,
  environmentUnits,
}: {
  prefill?: InventoryPrefill;
  sourceBanner?: SourceBanner;
  currentUser: CurrentUser | null;
  buildingNames?: Record<string, string>;
  unitNames?: Record<string, string>;
  environmentUnits?: EnvironmentUnitsSource;
}) {
  const [formState, setFormState] =
    useState<NewIssueFormState>(() => getInitialFormState(environmentUnits, prefill));
  const [showValidation, setShowValidation] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [createdIssueId, setCreatedIssueId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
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
  const {
    locations,
    buildings,
    units,
    selectedBuilding,
    selectedUnit,
    spaces,
  } = inventorySelection;
  const validationErrors = getValidationErrors(formState, currentUser);

  function updateForm(updates: Partial<NewIssueFormState>) {
    setFormState((current) => ({ ...current, ...updates }));
    setSubmitted(false);
    setDraftSaved(false);
  }

  function selectLocation(location: UnitLocation | "") {
    updateForm({
      location,
      buildingId: "",
      unitId: "",
      space: "",
    });
  }

  function selectBuilding(buildingId: string) {
    updateForm({
      buildingId,
      unitId: "",
      space: "",
    });
  }

  function selectUnit(unitId: string) {
    const unit = units.find((candidate) => candidate.id === unitId);
    const nextSpaces = resolveSpaceNames(environmentUnits, unit);

    updateForm({
      unitId,
      space: nextSpaces[0] ?? "",
    });
  }

  function saveDraft() {
    setDraftSaved(true);
    setSubmitted(false);
  }

  function submitMockIssue() {
    setShowValidation(true);

    if (validationErrors.length > 0 || !selectedBuilding || !selectedUnit) return;

    startTransition(async () => {
      const result = await createIssue({
        buildingId: selectedBuilding.id,
        unitId: selectedUnit.id,
        space: formState.space,
        category: formState.category,
        priority: formState.priority,
        assignedTeam: formState.assignedTeam,
        title: formState.title,
        description: formState.description,
        moveInBlocker: formState.moveInBlocker,
        evidencePlaceholder: evidenceFiles.length > 0,
        sourceInspectionId: prefill?.sourceInspectionId,
        sourceInspectionItemId: prefill?.sourceInspectionItemId,
      });

      if ("error" in result) {
        setSaveError(result.error);
        return;
      }

      setSaveError(null);
      setCreatedIssueId(result.issueId);
      setDraftSaved(false);
      setSubmitted(true);

      if (evidenceFiles.length > 0) {
        const failures = await uploadEvidenceFiles(result.issueId, evidenceFiles);
        setUploadWarning(
          failures.length > 0
            ? `Issue saved, but ${failures.length} of ${evidenceFiles.length} file(s) failed to upload: ${failures.join(", ")}`
            : null,
        );
      }
    });
  }

  async function uploadEvidenceFiles(issueId: string, files: File[]) {
    const failures: string[] = [];

    for (const file of files) {
      const body = new FormData();
      body.set("entityType", "issue");
      body.set("entityId", issueId);
      body.set("file", file);

      const result = await uploadAttachment(body);
      if ("error" in result) {
        failures.push(`${file.name} (${result.error})`);
      }
    }

    return failures;
  }

  function resetForm() {
    setFormState(initialFormState);
    setShowValidation(false);
    setSubmitted(false);
    setDraftSaved(false);
    setCreatedIssueId(null);
    setSaveError(null);
    setEvidenceFiles([]);
    setUploadWarning(null);
  }

  if (submitted && selectedBuilding && selectedUnit) {
    return (
      <GlassCard glow="cyan" padding="p-6">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-cyan-400">
          Saved to Database
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
          Issue submitted
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
          {formState.title} was saved as a real issue record for{" "}
          {selectedBuilding.name} / {selectedUnit.identifier} / {formState.space}.
          No resident data was recorded.
        </p>

        {uploadWarning ? (
          <p className="mt-3 max-w-3xl rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            {uploadWarning}
          </p>
        ) : null}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Category</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.category}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Priority</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.priority}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Assigned team</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.assignedTeam}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Blocker</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.moveInBlocker ? "Move-in blocker" : "Not blocking"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            Log another issue
          </button>
          {createdIssueId ? (
            <Link
              href={`/issues/${createdIssueId}`}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-center text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              View issue
            </Link>
          ) : null}
          <Link
            href="/issues"
            className="rounded-lg border border-slate-700 px-4 py-2 text-center text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Back to Issues
          </Link>
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      {sourceBanner ? (
        <GlassCard glow="cyan" interactive={false} padding="p-4" className="border-cyan-500/30 bg-cyan-500/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
                Logging issue from inspection finding
              </p>
              <p className="mt-1 text-sm font-medium text-slate-100">
                {sourceBanner.unitIdentifier} / {sourceBanner.spaceName} — {sourceBanner.label}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {sourceBanner.inspectionType} · Scheduled {sourceBanner.scheduledDate}
              </p>
            </div>
            <Link
              href={`/inspections/${sourceBanner.inspectionId}`}
              className="shrink-0 rounded-lg border border-cyan-500/40 px-3 py-2 text-xs font-medium text-cyan-300 hover:bg-cyan-500/10"
            >
              View source inspection
            </Link>
          </div>
        </GlassCard>
      ) : null}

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

      <MotionSection padding="p-5" delay={0.08}>
        <div className="grid gap-4 lg:grid-cols-4">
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
            <span className="text-sm font-medium text-slate-300">Category</span>
            <select
              value={formState.category}
              onChange={(event) =>
                updateForm({ category: event.target.value as IssueCategory | "" })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select category</option>
              {issueCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Priority</span>
            <select
              value={formState.priority}
              onChange={(event) =>
                updateForm({ priority: event.target.value as IssuePriority | "" })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select priority</option>
              {issuePriorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Assigned team
            </span>
            <select
              value={formState.assignedTeam}
              onChange={(event) =>
                updateForm({
                  assignedTeam: event.target.value as IssueAssignedTeam | "",
                })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select team</option>
              {issueAssignedTeams.map((team) => (
                <option key={team}>{team}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Issue title
            </span>
            <input
              value={formState.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              placeholder="Brief operational issue title"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Description
            </span>
            <textarea
              value={formState.description}
              onChange={(event) =>
                updateForm({ description: event.target.value })
              }
              placeholder="Describe the condition, readiness impact, or follow-up needed"
              rows={3}
              className="mt-2 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={formState.moveInBlocker}
              onChange={(event) =>
                updateForm({ moveInBlocker: event.target.checked })
              }
              className="h-4 w-4 accent-cyan-500"
            />
            Move-in blocker
          </label>

          <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                Evidence photos
                {evidenceFiles.length > 0 ? (
                  <span className="ml-2 text-xs font-medium text-cyan-400">
                    {evidenceFiles.length} selected
                  </span>
                ) : null}
              </span>
              <span className="rounded-md border border-slate-700 px-2 py-1 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800">
                Choose files
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                multiple
                className="hidden"
                onChange={(event) =>
                  setEvidenceFiles((current) => [...current, ...Array.from(event.target.files ?? [])])
                }
              />
            </label>
            <p className="mt-1 text-xs text-slate-500">
              Describe the condition shown in your notes — evidence files should
              never include resident-identifying content.
            </p>
            {evidenceFiles.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {evidenceFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between gap-2 rounded-md bg-slate-900 px-2 py-1 text-xs text-slate-400"
                  >
                    <span className="truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEvidenceFiles((current) => current.filter((_, i) => i !== index))
                      }
                      className="shrink-0 text-slate-500 hover:text-red-400"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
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

      <ActionDock
        message={
          saveError
            ? saveError
            : isPending
              ? "Saving..."
              : draftSaved
                ? "Draft kept locally for this session (not saved to the database)."
                : "Submitting logs a real issue record."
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
          onClick={submitMockIssue}
          disabled={isPending}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Submit issue
        </button>
      </ActionDock>
    </div>
  );
}
