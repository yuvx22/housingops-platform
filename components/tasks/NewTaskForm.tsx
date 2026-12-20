"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import VerifiedInventorySelector from "@/components/inventory/VerifiedInventorySelector";
import ActionDock from "@/components/ui/ActionDock";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { getIssueStatusTone, getPriorityTone } from "@/components/ui/StatusPill";
import {
  getInventorySpaceNames,
  getVerifiedInventoryBuildingById,
  getVerifiedInventorySelection,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import type { HousingIssue } from "@/data/issues";
import {
  taskPriorities,
  taskStaffMembers,
  taskTeams,
  taskTypes,
  type TaskPriority,
  type TaskStaffMember,
  type TaskTeam,
  type TaskType,
} from "@/data/tasks";
import type { UnitBuilding, UnitDetail, UnitLocation } from "@/data/units";
import { createTask } from "@/lib/actions/tasks";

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

type NewTaskFormState = {
  title: string;
  taskType: TaskType | "";
  priority: TaskPriority | "";
  assignedTeam: TaskTeam | "";
  assignedStaff: TaskStaffMember | "";
  dueDate: string;
  dueTime: string;
  linkedIssueId: string;
  location: UnitLocation | "";
  buildingId: string;
  unitId: string;
  space: string;
  instructions: string;
  evidencePlaceholder: boolean;
};

const initialFormState: NewTaskFormState = {
  title: "",
  taskType: "",
  priority: "",
  assignedTeam: "",
  assignedStaff: "",
  dueDate: "",
  dueTime: "",
  linkedIssueId: "",
  location: "",
  buildingId: "",
  unitId: "",
  space: "",
  instructions: "",
  evidencePlaceholder: false,
};

type TaskPrefill = {
  buildingId?: string;
  unitId?: string;
  issueId?: string;
};

const dueWindows = [
  "8:30 AM",
  "10:00 AM",
  "1:00 PM",
  "3:30 PM",
  "5:00 PM",
  "This week",
  "Before reinspection",
] as const;

const issueTeamMap: Record<HousingIssue["assignedTeam"], TaskTeam> = {
  "RA Inspection Team": "RA Inspection Team",
  Maintenance: "Maintenance",
  Housekeeping: "Housekeeping",
  "Paint Crew": "Paint Crew",
  "Vendor Escort": "Vendor Escort",
  "Operations Lead": "Operations Lead",
  "Pending Assignment": "Turn Desk",
};

const issueCategoryTaskTypeMap: Record<HousingIssue["category"], TaskType> = {
  Maintenance: "Maintenance Follow-Up",
  Cleaning: "Cleaning Verification",
  Paint: "Maintenance Follow-Up",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance Follow-Up",
  "Mold/Moisture": "Vendor Escort",
  Furniture: "Maintenance Follow-Up",
  Appliance: "Maintenance Follow-Up",
  Safety: "Reinspection",
  Other: "General Operations",
};

function getValidationErrors(formState: NewTaskFormState, currentUser: CurrentUser | null) {
  const errors: string[] = [];

  if (!currentUser) errors.push("You must be signed in to create a task.");
  if (!formState.title.trim()) errors.push("Task title is required.");
  if (!formState.taskType) errors.push("Task type is required.");
  if (!formState.priority) errors.push("Priority is required.");
  if (!formState.assignedTeam) errors.push("Assigned team is required.");
  if (!formState.dueDate) errors.push("Due date is required.");
  if (!formState.dueTime) errors.push("Due window is required.");
  if (!formState.location) errors.push("Location is required.");
  if (!formState.buildingId) errors.push("Building is required.");
  if (!formState.unitId) errors.push("Unit or room is required.");
  if (!formState.space) errors.push("Space is required.");
  if (!formState.instructions.trim()) {
    errors.push("Description or instructions are required.");
  }

  return errors;
}

function getFormStateFromIssue(issue: HousingIssue): NewTaskFormState {
  return {
    ...initialFormState,
    linkedIssueId: issue.id,
    location: issue.location as UnitLocation,
    buildingId: issue.buildingId,
    unitId: issue.unitId,
    space: issue.roomOrSpace,
    taskType: issueCategoryTaskTypeMap[issue.category],
    priority: issue.priority,
    assignedTeam: issueTeamMap[issue.assignedTeam],
    dueDate: issue.dueDate,
    title: `${issue.category} follow-up for ${issue.roomOrSpace}`,
    instructions: `Follow up on ${issue.id}: ${issue.title}. Verify the condition and update the operations queue.`,
  };
}

function getInitialFormState(
  environmentUnits: EnvironmentUnitsSource | undefined,
  prefill: TaskPrefill | undefined,
  issues: HousingIssue[],
): NewTaskFormState {
  const issue = prefill?.issueId
    ? issues.find((candidate) => candidate.id === prefill.issueId)
    : undefined;

  if (issue) {
    return getFormStateFromIssue(issue);
  }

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

type CurrentUser = {
  name: string;
  roleLabel: string;
};

export default function NewTaskForm({
  prefill,
  issues,
  currentUser,
  buildingNames,
  unitNames,
  environmentUnits,
}: {
  prefill?: TaskPrefill;
  issues: HousingIssue[];
  currentUser: CurrentUser | null;
  buildingNames?: Record<string, string>;
  unitNames?: Record<string, string>;
  environmentUnits?: EnvironmentUnitsSource;
}) {
  const [formState, setFormState] =
    useState<NewTaskFormState>(() => getInitialFormState(environmentUnits, prefill, issues));
  const [showValidation, setShowValidation] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null);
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
  const selectedIssue = useMemo(
    () => issues.find((issue) => issue.id === formState.linkedIssueId),
    [issues, formState.linkedIssueId],
  );
  const spaces = useMemo(() => {
    const derivedSpaces = resolveSpaceNames(environmentUnits, selectedUnit);
    if (
      selectedIssue &&
      selectedIssue.roomOrSpace &&
      !derivedSpaces.includes(selectedIssue.roomOrSpace)
    ) {
      return [selectedIssue.roomOrSpace, ...derivedSpaces];
    }

    return derivedSpaces;
  }, [environmentUnits, selectedIssue, selectedUnit]);
  const validationErrors = getValidationErrors(formState, currentUser);

  function updateForm(updates: Partial<NewTaskFormState>) {
    setFormState((current) => ({ ...current, ...updates }));
    setSubmitted(false);
    setDraftSaved(false);
  }

  function selectIssue(issueId: string) {
    const issue = issues.find((candidate) => candidate.id === issueId);

    if (!issue) {
      updateForm({ linkedIssueId: "" });
      return;
    }

    updateForm({
      ...getFormStateFromIssue(issue),
      title: formState.title || `${issue.category} follow-up for ${issue.roomOrSpace}`,
      instructions:
        formState.instructions ||
        `Follow up on ${issue.id}: ${issue.title}. Verify the condition and update the operations queue.`,
    });
  }

  function selectLocation(location: UnitLocation | "") {
    updateForm({
      location,
      buildingId: "",
      unitId: "",
      space: "",
      linkedIssueId: "",
    });
  }

  function selectBuilding(buildingId: string) {
    updateForm({
      buildingId,
      unitId: "",
      space: "",
      linkedIssueId: "",
    });
  }

  function selectUnit(unitId: string) {
    const unit = units.find((candidate) => candidate.id === unitId);
    const nextSpaces = resolveSpaceNames(environmentUnits, unit);

    updateForm({
      unitId,
      space: nextSpaces[0] ?? "",
      linkedIssueId: "",
    });
  }

  function saveDraft() {
    setDraftSaved(true);
    setSubmitted(false);
  }

  function submitMockTask() {
    setShowValidation(true);

    if (validationErrors.length > 0 || !selectedBuilding || !selectedUnit) return;

    startTransition(async () => {
      const result = await createTask({
        title: formState.title,
        taskType: formState.taskType,
        priority: formState.priority,
        assignedTeam: formState.assignedTeam,
        assignedStaff: formState.assignedStaff,
        dueDate: formState.dueDate,
        dueTime: formState.dueTime,
        instructions: formState.instructions,
        evidencePlaceholder: formState.evidencePlaceholder,
        buildingId: selectedBuilding.id,
        unitId: selectedUnit.id,
        space: formState.space,
        linkedIssueId: formState.linkedIssueId || undefined,
      });

      if ("error" in result) {
        setSaveError(result.error);
        return;
      }

      setSaveError(null);
      setCreatedTaskId(result.taskId);
      setDraftSaved(false);
      setSubmitted(true);
    });
  }

  function resetForm() {
    setFormState(initialFormState);
    setShowValidation(false);
    setSubmitted(false);
    setDraftSaved(false);
    setCreatedTaskId(null);
    setSaveError(null);
  }

  if (submitted && selectedBuilding && selectedUnit) {
    return (
      <GlassCard glow="cyan" padding="p-6">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-cyan-400">
          Saved to Database
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
          Task submitted
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
          {formState.title} was saved as a real task record for{" "}
          {selectedBuilding.name} / {selectedUnit.identifier} / {formState.space}.
          No resident data was recorded.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-sm text-slate-500">Task type</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.taskType}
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
            <p className="text-sm text-slate-500">Linked issue</p>
            <p className="mt-2 font-semibold text-slate-100">
              {formState.linkedIssueId || "None"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            Create another task
          </button>
          {createdTaskId ? (
            <Link
              href={`/tasks/${createdTaskId}`}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-center text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              View task
            </Link>
          ) : null}
          <Link
            href="/tasks"
            className="rounded-lg border border-slate-700 px-4 py-2 text-center text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Back to Tasks
          </Link>
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      <MotionSection padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Task title
            </span>
            <input
              value={formState.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              placeholder="Brief operational task title"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Task type</span>
            <select
              value={formState.taskType}
              onChange={(event) =>
                updateForm({ taskType: event.target.value as TaskType | "" })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select type</option>
              {taskTypes.map((taskType) => (
                <option key={taskType}>{taskType}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Priority</span>
            <select
              value={formState.priority}
              onChange={(event) =>
                updateForm({
                  priority: event.target.value as TaskPriority | "",
                })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select priority</option>
              {taskPriorities.map((priority) => (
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
                  assignedTeam: event.target.value as TaskTeam | "",
                })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select team</option>
              {taskTeams.map((team) => (
                <option key={team}>{team}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Assigned staff
            </span>
            <select
              value={formState.assignedStaff}
              onChange={(event) =>
                updateForm({
                  assignedStaff: event.target.value as TaskStaffMember | "",
                })
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Optional</option>
              {taskStaffMembers.map((staff) => (
                <option key={staff}>{staff}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Due date</span>
            <input
              type="date"
              value={formState.dueDate}
              onChange={(event) => updateForm({ dueDate: event.target.value })}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Due window
            </span>
            <select
              value={formState.dueTime}
              onChange={(event) => updateForm({ dueTime: event.target.value })}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">Select window</option>
              {dueWindows.map((window) => (
                <option key={window}>{window}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Link issue
            </span>
            <select
              value={formState.linkedIssueId}
              onChange={(event) => selectIssue(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="">No linked issue</option>
              {issues.slice(0, 120).map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issue.id} / {issue.buildingName} / {issue.unitIdentifier}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedIssue ? (
          <div className="mt-5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-cyan-300">
                  Linked issue: {selectedIssue.id}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {selectedIssue.title}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusPill tone={getIssueStatusTone(selectedIssue.status)}>
                  {selectedIssue.status}
                </StatusPill>
                <StatusPill tone={getPriorityTone(selectedIssue.priority)}>
                  {selectedIssue.priority}
                </StatusPill>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-400">
              {selectedIssue.buildingName} / {selectedIssue.unitIdentifier} /{" "}
              {selectedIssue.roomOrSpace} / {selectedIssue.category}
            </p>
          </div>
        ) : null}
      </MotionSection>

      <MotionSection padding="p-5" delay={0.08}>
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

      <MotionSection padding="p-5" delay={0.14}>
        <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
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
            <span className="text-sm font-medium text-slate-300">
              Description / instructions
            </span>
            <textarea
              value={formState.instructions}
              onChange={(event) =>
                updateForm({ instructions: event.target.value })
              }
              placeholder="Describe the work, verification steps, access needs, or handoff notes"
              rows={4}
              className="mt-2 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
          </label>
        </div>

        <label className="mt-4 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={formState.evidencePlaceholder}
            onChange={(event) =>
              updateForm({ evidencePlaceholder: event.target.checked })
            }
            className="h-4 w-4 accent-cyan-500"
          />
          Evidence/photo placeholder
        </label>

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
                : "Submitting creates a real task record."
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
          onClick={submitMockTask}
          disabled={isPending}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Submit task
        </button>
      </ActionDock>
    </div>
  );
}
