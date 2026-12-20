"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import MotionSection from "@/components/ui/MotionSection";
import StatusPill from "@/components/ui/StatusPill";
import { issueAssignedTeams, issueCategories, issuePriorities, type IssueAssignedTeam, type IssueCategory } from "@/data/issues";
import { taskTeams, taskTypes, type TaskTeam, type TaskType } from "@/data/tasks";
import type { Priority } from "@/db/schema";
import {
  acceptIssueSuggestion,
  generateInspectionSuggestions,
  type InspectionSuggestion,
} from "@/lib/actions/ai-suggestions";

type EditableSuggestion = {
  title: string;
  description: string;
  category: IssueCategory;
  priority: Priority;
  moveInBlocker: boolean;
  assignedTeam: IssueAssignedTeam;
  createTask: boolean;
  task: {
    title: string;
    taskType: TaskType;
    assignedTeam: TaskTeam;
    priority: Priority;
    instructions: string;
  };
};

type CardStatus = "idle" | "pending" | "error" | "created" | "dismissed";

const selectClass =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500";
const inputClass = selectClass;

function editableFromSuggestion(suggestion: InspectionSuggestion & { kind: "new" }): EditableSuggestion {
  const { suggestion: ai } = suggestion;
  return {
    title: ai.title,
    description: ai.description,
    category: ai.category,
    priority: ai.priority,
    moveInBlocker: ai.moveInBlocker,
    assignedTeam: ai.recommendedTeam,
    createTask: ai.taskSuggested,
    task: {
      title: ai.task?.title ?? `Follow up: ${ai.category} in ${suggestion.spaceName}`,
      taskType: ai.task?.taskType ?? "Maintenance Follow-Up",
      assignedTeam: ai.task?.assignedTeam ?? "Maintenance",
      priority: ai.task?.priority ?? ai.priority,
      instructions: ai.task?.instructions ?? "",
    },
  };
}

export default function AiSuggestionsPanel({
  inspectionId,
  hasFindings,
  canGenerate,
}: {
  inspectionId: string;
  hasFindings: boolean;
  canGenerate: boolean;
}) {
  const router = useRouter();
  const [suggestions, setSuggestions] = useState<InspectionSuggestion[]>([]);
  const [edits, setEdits] = useState<Record<string, EditableSuggestion>>({});
  const [statuses, setStatuses] = useState<Record<string, CardStatus>>({});
  const [results, setResults] = useState<Record<string, { issueId: string; taskId?: string }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [droppedFindings, setDroppedFindings] = useState<string[]>([]);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!hasFindings || !canGenerate) return null;

  function generate() {
    setGenError(null);

    startTransition(async () => {
      const result = await generateInspectionSuggestions(inspectionId);

      if ("error" in result) {
        setGenError(result.error);
        return;
      }

      setSuggestions(result.suggestions);
      setDroppedFindings(result.droppedFindings);
      setProviderUsed(result.provider);
      setGenerated(true);

      const nextEdits: Record<string, EditableSuggestion> = {};
      for (const suggestion of result.suggestions) {
        if (suggestion.kind === "new") {
          nextEdits[suggestion.itemId] = editableFromSuggestion(suggestion);
        }
      }
      setEdits(nextEdits);
      setStatuses({});
      setErrors({});
    });
  }

  function updateEdit(itemId: string, updates: Partial<EditableSuggestion>) {
    setEdits((current) => ({ ...current, [itemId]: { ...current[itemId], ...updates } }));
  }

  function updateTask(itemId: string, updates: Partial<EditableSuggestion["task"]>) {
    setEdits((current) => ({
      ...current,
      [itemId]: { ...current[itemId], task: { ...current[itemId].task, ...updates } },
    }));
  }

  function dismiss(itemId: string) {
    setStatuses((current) => ({ ...current, [itemId]: "dismissed" }));
  }

  function accept(suggestion: InspectionSuggestion & { kind: "new" }) {
    const edit = edits[suggestion.itemId];
    if (!edit) return;

    setStatuses((current) => ({ ...current, [suggestion.itemId]: "pending" }));

    startTransition(async () => {
      const result = await acceptIssueSuggestion({
        inspectionId,
        inspectionItemId: suggestion.itemId,
        title: edit.title,
        description: edit.description,
        category: edit.category,
        priority: edit.priority,
        moveInBlocker: edit.moveInBlocker,
        assignedTeam: edit.assignedTeam,
        createTask: edit.createTask,
        task: edit.createTask ? edit.task : undefined,
      });

      if ("error" in result) {
        setStatuses((current) => ({ ...current, [suggestion.itemId]: "error" }));
        setErrors((current) => ({ ...current, [suggestion.itemId]: result.error }));
        return;
      }

      setStatuses((current) => ({ ...current, [suggestion.itemId]: "created" }));
      setResults((current) => ({
        ...current,
        [suggestion.itemId]: { issueId: result.issueId, taskId: result.taskId },
      }));
      router.refresh();
    });
  }

  const activeSuggestions = suggestions.filter(
    (suggestion) => statuses[suggestion.itemId] !== "dismissed",
  );

  return (
    <MotionSection padding="p-6" eyebrow="AI Issue / Task Suggestions" title="Suggested follow-up from this inspection">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone="purple">AI Suggested</StatusPill>
        <StatusPill tone="amber">Human review required</StatusPill>
        <StatusPill tone="neutral">Nothing is created until you accept</StatusPill>
      </div>

      <p className="mt-2 text-sm text-slate-500">
        Generate draft Issue (and, where warranted, Task) suggestions from this inspection&apos;s
        Failed and Needs Attention findings. Each suggestion is fully editable — nothing is saved
        to the database until you accept it.
      </p>

      {!generated ? (
        <button
          type="button"
          onClick={generate}
          disabled={isPending}
          className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Generating..." : "Generate AI Suggestions"}
        </button>
      ) : null}

      {genError ? (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {genError}
        </p>
      ) : null}

      {generated ? (
        <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-500">
          {providerUsed === "anthropic" ? "Anthropic API suggestions" : "Local deterministic suggestions"}
        </p>
      ) : null}

      {droppedFindings.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-semibold text-amber-300">Some findings couldn&apos;t be drafted:</p>
          <ul className="mt-2 space-y-1 text-sm text-amber-100/80">
            {droppedFindings.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {generated && activeSuggestions.length === 0 ? (
        <p className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
          No suggestions to review — every Failed/Needs Attention finding on this inspection either
          already has an open issue or was dismissed.
        </p>
      ) : null}

      <div className="mt-4 space-y-4">
        {activeSuggestions.map((suggestion) => {
          if (suggestion.kind === "duplicate") {
            return (
              <div
                key={suggestion.itemId}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone="neutral">Existing issue found</StatusPill>
                  <p className="text-sm font-semibold text-slate-100">
                    {suggestion.spaceName} — {suggestion.itemLabel}
                  </p>
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  An open {suggestion.category} issue already covers {suggestion.spaceName} on this
                  unit — the AI did not suggest a near-duplicate.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Link
                    href={suggestion.existingIssueHref}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-300 hover:bg-cyan-500/20"
                  >
                    View existing issue: {suggestion.existingIssueTitle}
                  </Link>
                  <button
                    type="button"
                    onClick={() => dismiss(suggestion.itemId)}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-slate-600 hover:bg-slate-800"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            );
          }

          const edit = edits[suggestion.itemId];
          const status = statuses[suggestion.itemId] ?? "idle";
          if (!edit) return null;

          if (status === "created") {
            const result = results[suggestion.itemId];
            return (
              <div
                key={suggestion.itemId}
                className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4"
              >
                <p className="text-sm font-semibold text-cyan-200">
                  Created from {suggestion.spaceName} — {suggestion.itemLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-sm">
                  {result ? (
                    <Link href={`/issues/${result.issueId}`} className="text-cyan-300 hover:text-cyan-200">
                      View issue {result.issueId}
                    </Link>
                  ) : null}
                  {result?.taskId ? (
                    <Link href={`/tasks/${result.taskId}`} className="text-cyan-300 hover:text-cyan-200">
                      View task {result.taskId}
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          }

          return (
            <div key={suggestion.itemId} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone="purple">AI Suggested</StatusPill>
                <p className="text-sm font-semibold text-slate-100">
                  {suggestion.spaceName} — {suggestion.itemLabel} ({suggestion.status})
                </p>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Issue title</span>
                  <input
                    value={edit.title}
                    onChange={(event) => updateEdit(suggestion.itemId, { title: event.target.value })}
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Category</span>
                  <select
                    value={edit.category}
                    onChange={(event) =>
                      updateEdit(suggestion.itemId, { category: event.target.value as IssueCategory })
                    }
                    className={selectClass}
                  >
                    {issueCategories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Priority</span>
                  <select
                    value={edit.priority}
                    onChange={(event) => updateEdit(suggestion.itemId, { priority: event.target.value as Priority })}
                    className={selectClass}
                  >
                    {issuePriorities.map((priority) => (
                      <option key={priority}>{priority}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Assigned team</span>
                  <select
                    value={edit.assignedTeam}
                    onChange={(event) =>
                      updateEdit(suggestion.itemId, { assignedTeam: event.target.value as IssueAssignedTeam })
                    }
                    className={selectClass}
                  >
                    {issueAssignedTeams.map((team) => (
                      <option key={team}>{team}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="mt-3 block">
                <span className="text-sm font-medium text-slate-300">Description</span>
                <textarea
                  value={edit.description}
                  onChange={(event) => updateEdit(suggestion.itemId, { description: event.target.value })}
                  rows={2}
                  className={`${inputClass} resize-none`}
                />
              </label>

              <label className="mt-3 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={edit.moveInBlocker}
                  onChange={(event) => updateEdit(suggestion.itemId, { moveInBlocker: event.target.checked })}
                  className="h-4 w-4 accent-cyan-500"
                />
                Move-in blocker
              </label>

              <label className="mt-3 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={edit.createTask}
                  onChange={(event) => updateEdit(suggestion.itemId, { createTask: event.target.checked })}
                  className="h-4 w-4 accent-cyan-500"
                />
                Also create a follow-up task
              </label>

              {edit.createTask ? (
                <div className="mt-3 grid gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-300">Task title</span>
                    <input
                      value={edit.task.title}
                      onChange={(event) => updateTask(suggestion.itemId, { title: event.target.value })}
                      className={inputClass}
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-medium text-slate-300">Task type</span>
                    <select
                      value={edit.task.taskType}
                      onChange={(event) => updateTask(suggestion.itemId, { taskType: event.target.value as TaskType })}
                      className={selectClass}
                    >
                      {taskTypes.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-sm font-medium text-slate-300">Task team</span>
                    <select
                      value={edit.task.assignedTeam}
                      onChange={(event) =>
                        updateTask(suggestion.itemId, { assignedTeam: event.target.value as TaskTeam })
                      }
                      className={selectClass}
                    >
                      {taskTeams.map((team) => (
                        <option key={team}>{team}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-sm font-medium text-slate-300">Task instructions</span>
                    <textarea
                      value={edit.task.instructions}
                      onChange={(event) => updateTask(suggestion.itemId, { instructions: event.target.value })}
                      rows={2}
                      className={`${inputClass} resize-none`}
                    />
                  </label>
                </div>
              ) : null}

              {status === "error" && errors[suggestion.itemId] ? (
                <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                  {errors[suggestion.itemId]}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => accept(suggestion)}
                  disabled={status === "pending"}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === "pending" ? "Creating..." : "Accept & Create"}
                </button>
                <button
                  type="button"
                  onClick={() => dismiss(suggestion.itemId)}
                  disabled={status === "pending"}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Dismiss
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </MotionSection>
  );
}
