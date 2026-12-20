"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  getVerifiedInventoryBuildingById,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import type { IssueAssignedTeam, IssueCategory } from "@/data/issues";
import type { TaskTeam, TaskType } from "@/data/tasks";
import { db } from "@/db";
import {
  auditLogs,
  inspectionItems,
  inspections,
  issues,
  ROOT_ORGANIZATION_ID,
  tasks,
  type Priority,
} from "@/db/schema";
import { getAiNotesProvider, type AiIssueTaskSuggestion, type AiProviderId } from "@/lib/ai";
import { createRateLimiter } from "@/lib/ai/rateLimiter";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";

// Findings this batch can suggest against — an inspection must have already
// been submitted (human-approved, per Batch 5) with at least one Failed or
// Needs Attention item before suggestions are offered.
const SUGGESTIBLE_INSPECTION_STATUSES: string[] = ["Completed", "Reinspection Required"];
const SUGGESTIBLE_ITEM_STATUSES: string[] = ["Failed", "Needs Attention"];

const isRateLimited = createRateLimiter(60_000, 8);

function dedupeKey(spaceName: string, category: string) {
  return `${spaceName}::${category}`;
}

export type InspectionSuggestion =
  | {
      kind: "duplicate";
      itemId: string;
      spaceName: string;
      itemLabel: string;
      category: IssueCategory;
      existingIssueId: string;
      existingIssueTitle: string;
      existingIssueHref: string;
    }
  | {
      kind: "new";
      itemId: string;
      spaceName: string;
      itemLabel: string;
      status: "Failed" | "Needs Attention";
      category: IssueCategory;
      priority: Priority;
      moveInBlocker: boolean;
      notes: string;
      suggestion: AiIssueTaskSuggestion;
    };

export type GenerateSuggestionsResult =
  | { error: string }
  | {
      success: true;
      provider: AiProviderId;
      suggestions: InspectionSuggestion[];
      droppedFindings: string[];
    };

export async function generateInspectionSuggestions(
  inspectionId: string,
): Promise<GenerateSuggestionsResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to generate AI suggestions." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot use AI issue/task suggestions.` };
  }

  if (isRateLimited(user.id)) {
    return {
      error: "Too many AI suggestion requests in a short time. Wait a moment and try again.",
    };
  }

  const inspection = db.select().from(inspections).where(eq(inspections.id, inspectionId)).get();
  if (!inspection) {
    return { error: "Inspection not found." };
  }
  if (!SUGGESTIBLE_INSPECTION_STATUSES.includes(inspection.status)) {
    return { error: "AI suggestions are only available for submitted inspections." };
  }

  const building = getVerifiedInventoryBuildingById(inspection.buildingId);
  const unit = getVerifiedInventoryUnitById(building, inspection.unitRoomId);
  if (!building || !unit) {
    return { error: "This inspection's unit could not be resolved against verified inventory." };
  }

  const items = db
    .select()
    .from(inspectionItems)
    .where(eq(inspectionItems.inspectionId, inspectionId))
    .all();
  const findings = items.filter((item) => SUGGESTIBLE_ITEM_STATUSES.includes(item.status));

  if (findings.length === 0) {
    return { success: true, provider: getAiNotesProvider().id, suggestions: [], droppedFindings: [] };
  }

  const openIssues = db
    .select()
    .from(issues)
    .where(
      and(
        eq(issues.buildingId, inspection.buildingId),
        eq(issues.unitRoomId, inspection.unitRoomId),
        ne(issues.status, "Resolved"),
      ),
    )
    .all();
  const existingByKey = new Map(
    openIssues
      .filter((issue) => issue.spaceName)
      .map((issue) => [dedupeKey(issue.spaceName as string, issue.category), issue]),
  );

  const provider = getAiNotesProvider();
  const suggestions: InspectionSuggestion[] = [];
  const droppedFindings: string[] = [];

  for (const finding of findings) {
    const category = (finding.issueCategory ?? "Maintenance") as IssueCategory;
    const existing = existingByKey.get(dedupeKey(finding.spaceName, category));

    if (existing) {
      suggestions.push({
        kind: "duplicate",
        itemId: finding.id,
        spaceName: finding.spaceName,
        itemLabel: finding.label,
        category,
        existingIssueId: existing.id,
        existingIssueTitle: existing.title,
        existingIssueHref: `/issues/${existing.id}`,
      });
      continue;
    }

    try {
      const suggestion = await provider.suggestIssueTask({
        unitIdentifier: unit.identifier,
        buildingName: building.name,
        spaceName: finding.spaceName,
        itemLabel: finding.label,
        status: finding.status as "Failed" | "Needs Attention",
        category: finding.issueCategory ?? "",
        priority: finding.priority,
        moveInBlocker: finding.moveInBlocker,
        notes: finding.notes ?? "",
      });

      suggestions.push({
        kind: "new",
        itemId: finding.id,
        spaceName: finding.spaceName,
        itemLabel: finding.label,
        status: finding.status as "Failed" | "Needs Attention",
        category,
        priority: finding.priority,
        moveInBlocker: finding.moveInBlocker,
        notes: finding.notes ?? "",
        suggestion,
      });
    } catch (error) {
      console.error("AI issue/task suggestion failed:", error);
      droppedFindings.push(`${finding.spaceName} — ${finding.label} couldn't be drafted and was skipped.`);
    }
  }

  return { success: true, provider: provider.id, suggestions, droppedFindings };
}

export type AcceptSuggestionInput = {
  inspectionId: string;
  inspectionItemId: string;
  title: string;
  description: string;
  category: IssueCategory;
  priority: Priority;
  moveInBlocker: boolean;
  assignedTeam: IssueAssignedTeam;
  createTask: boolean;
  task?: {
    title: string;
    taskType: TaskType;
    assignedTeam: TaskTeam;
    priority: Priority;
    instructions: string;
  };
};

export type AcceptSuggestionResult =
  | { error: string }
  | { success: true; issueId: string; taskId?: string };

export async function acceptIssueSuggestion(
  input: AcceptSuggestionInput,
): Promise<AcceptSuggestionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to approve an AI suggestion." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot approve AI suggestions.` };
  }

  if (!input.title.trim() || !input.category || !input.priority || !input.assignedTeam) {
    return { error: "Complete all required fields before accepting this suggestion." };
  }

  const inspection = db.select().from(inspections).where(eq(inspections.id, input.inspectionId)).get();
  if (!inspection) {
    return { error: "Inspection not found." };
  }

  const item = db
    .select()
    .from(inspectionItems)
    .where(eq(inspectionItems.id, input.inspectionItemId))
    .get();
  if (!item || item.inspectionId !== input.inspectionId) {
    return { error: "This inspection finding could not be found." };
  }

  const building = getVerifiedInventoryBuildingById(inspection.buildingId);
  const unit = getVerifiedInventoryUnitById(building, inspection.unitRoomId);
  if (!building || !unit) {
    return { error: "This inspection's unit could not be resolved against verified inventory." };
  }

  // Race guard: re-check no open issue for this unit/space/category combo
  // was created (by this or another reviewer) since suggestions were generated.
  const duplicate = db
    .select()
    .from(issues)
    .where(
      and(
        eq(issues.buildingId, inspection.buildingId),
        eq(issues.unitRoomId, inspection.unitRoomId),
        eq(issues.spaceName, item.spaceName),
        eq(issues.category, input.category),
        ne(issues.status, "Resolved"),
      ),
    )
    .get();
  if (duplicate) {
    return {
      error: `An open issue for ${item.spaceName} / ${input.category} already exists (${duplicate.id}). Link to it instead of creating a duplicate.`,
    };
  }

  const issueId = `issue-ai-${input.inspectionItemId}-${Date.now()}`;
  const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let taskId: string | undefined;

  db.transaction((tx) => {
    tx.insert(issues)
      .values({
        id: issueId,
        organizationId: ROOT_ORGANIZATION_ID,
        title: input.title,
        buildingId: inspection.buildingId,
        unitRoomId: inspection.unitRoomId,
        spaceId: item.spaceId,
        spaceName: item.spaceName,
        sourceInspectionId: input.inspectionId,
        sourceInspectionItemId: input.inspectionItemId,
        category: input.category,
        priority: input.priority,
        status: "Open",
        assignedTeam: input.assignedTeam,
        description: input.description,
        moveInBlocker: input.moveInBlocker,
        evidencePlaceholder: false,
        dueDate,
        reportedByUserId: user.id,
        originType: "ai",
      })
      .run();

    tx.insert(auditLogs)
      .values({
        id: `audit-${issueId}-${Date.now()}`,
        entityType: "issue",
        entityId: issueId,
        action: "ai_suggestion_accepted",
        actorUserId: user.id,
        originType: "ai",
        summary: `${user.name} approved an AI-suggested ${input.category} issue for ${unit.identifier} (from inspection ${input.inspectionId}).`,
        diff: JSON.stringify({ source: "ai_suggestion", inspectionItemId: input.inspectionItemId }),
      })
      .run();

    if (input.createTask && input.task) {
      taskId = `task-ai-${input.inspectionItemId}-${Date.now()}`;
      const taskDueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      tx.insert(tasks)
        .values({
          id: taskId,
          organizationId: ROOT_ORGANIZATION_ID,
          title: input.task.title,
          taskType: input.task.taskType,
          buildingId: inspection.buildingId,
          unitRoomId: inspection.unitRoomId,
          spaceName: item.spaceName,
          assignedStaffName: "Unassigned",
          assignedTeam: input.task.assignedTeam,
          priority: input.task.priority,
          status: "Unassigned",
          instructions: input.task.instructions,
          evidencePlaceholder: false,
          dueDate: taskDueDate,
          dueTime: "17:00",
          relatedIssueId: issueId,
          relatedInspectionId: input.inspectionId,
          createdByUserId: user.id,
          originType: "ai",
        })
        .run();

      tx.insert(auditLogs)
        .values({
          id: `audit-${taskId}-${Date.now()}`,
          entityType: "task",
          entityId: taskId,
          action: "ai_suggestion_accepted",
          actorUserId: user.id,
          originType: "ai",
          summary: `${user.name} approved an AI-suggested follow-up task for ${unit.identifier} (linked to issue ${issueId}).`,
          diff: JSON.stringify({ source: "ai_suggestion", inspectionItemId: input.inspectionItemId, issueId }),
        })
        .run();
    }
  });

  revalidatePath("/", "layout");

  return { success: true, issueId, taskId };
}
