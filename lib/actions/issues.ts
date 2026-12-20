"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { IssueAssignedTeam, IssueCategory, IssuePriority } from "@/data/issues";
import { auditLogs, inspectionItems, issueAssignedTeamValues, issueStatusValues, issues, spaces } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { withOperationalContext, type OperationalDb } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { resolveRequiredUnitSelection } from "@/lib/queries/operationalUnitContext";

export type CreateIssueInput = {
  buildingId: string;
  unitId: string;
  space: string;
  category: IssueCategory | "";
  priority: IssuePriority | "";
  assignedTeam: IssueAssignedTeam | "";
  title: string;
  description: string;
  moveInBlocker: boolean;
  evidencePlaceholder: boolean;
  sourceInspectionId?: string;
  sourceInspectionItemId?: string;
};

export type ActionResult = { error: string } | { success: true; issueId: string };

// `actorUserId` is null for a Simulation write -- see
// lib/actions/inspections.ts's saveInspectionToSimulation for why.
function logAudit(db: OperationalDb, entityId: string, action: string, actorUserId: string | null, summary: string) {
  db.insert(auditLogs)
    .values({
      id: `audit-${entityId}-${Date.now()}`,
      entityType: "issue" as const,
      entityId,
      action,
      actorUserId,
      originType: "human",
      summary,
    })
    .run();
}

export async function createIssue(input: CreateIssueInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to log an issue." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot log new issues.` };
  }

  if (!input.category || !input.priority || !input.assignedTeam) {
    return { error: "Complete all required fields before submitting." };
  }

  const repository = await getActiveRepository();

  const result = await withOperationalContext(({ db, organizationId, environmentType, clock }) => {
    const selection = resolveRequiredUnitSelection(environmentType, repository, input.buildingId, input.unitId);
    if (!selection) {
      return { error: "Select a valid location, building, and unit before submitting." };
    }

    const realSpaces = db.select().from(spaces).where(eq(spaces.unitRoomId, selection.unitId)).all();
    const bedroomMatch = input.space.match(/^Bedroom ([A-D])$/);
    const realSpaceId = bedroomMatch
      ? (realSpaces.find((space) => space.label === bedroomMatch[1])?.id ?? null)
      : input.space === "Room"
        ? (realSpaces.find((space) => space.label === "Room")?.id ?? null)
        : null;

    const issueId = `issue-${selection.unitId}-${Date.now()}`;
    // OperationalClock-driven due date (Phase 3B): 7 days from the
    // environment's OWN current time -- real wall-clock time for Bayview,
    // the founder-controlled simulated instant for Simulation. The fixed
    // 7-day policy itself is retained unchanged; see
    // docs/testing/TIME_DEPENDENCY_INVENTORY.md for why this is
    // deliberately not redesigned this phase.
    const dueDate = new Date(clock.now().getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const actorUserId = environmentType === "simulation" ? null : user.id;

    db.insert(issues)
      .values({
        id: issueId,
        organizationId: organizationId,
        title: input.title,
        buildingId: selection.buildingId,
        unitRoomId: selection.unitId,
        spaceId: realSpaceId,
        spaceName: input.space || selection.defaultSpaceName,
        sourceInspectionId: input.sourceInspectionId ?? null,
        sourceInspectionItemId: input.sourceInspectionItemId ?? null,
        category: input.category as IssueCategory,
        priority: input.priority as IssuePriority,
        status: "Open",
        assignedTeam: input.assignedTeam as IssueAssignedTeam,
        description: input.description,
        moveInBlocker: input.moveInBlocker,
        evidencePlaceholder: input.evidencePlaceholder,
        dueDate,
        reportedByUserId: actorUserId,
        originType: "human",
      })
      .run();

    const sourceItem = input.sourceInspectionItemId
      ? db.select().from(inspectionItems).where(eq(inspectionItems.id, input.sourceInspectionItemId)).get()
      : undefined;
    const sourceContext = sourceItem
      ? ` Sourced from inspection finding "${sourceItem.label}" (${sourceItem.spaceName}, inspection ${input.sourceInspectionId}).`
      : "";
    logAudit(
      db,
      issueId,
      "created",
      actorUserId,
      `${user.name} logged a ${input.category} issue for ${selection.unitIdentifier}.${sourceContext}`,
    );

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function assignNextTeam(issueId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
    if (!issue) return { error: "Issue not found." };

    const currentIndex = issueAssignedTeamValues.indexOf(issue.assignedTeam);
    const nextTeam = issueAssignedTeamValues[(currentIndex + 1) % issueAssignedTeamValues.length];

    db.update(issues).set({ assignedTeam: nextTeam, updatedAt: new Date().toISOString() }).where(eq(issues.id, issueId)).run();
    logAudit(db, issueId, "team_assigned", environmentType === "simulation" ? null : user.id, `${user.name} reassigned this issue to ${nextTeam}.`);

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function advanceStatus(issueId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
    if (!issue) return { error: "Issue not found." };

    const currentIndex = issueStatusValues.indexOf(issue.status);
    const nextStatus = issueStatusValues[(currentIndex + 1) % issueStatusValues.length];

    db.update(issues)
      .set({
        status: nextStatus,
        resolvedAt: nextStatus === "Resolved" ? new Date().toISOString() : issue.resolvedAt,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(issues.id, issueId))
      .run();
    logAudit(db, issueId, "status_changed", environmentType === "simulation" ? null : user.id, `${user.name} changed status to ${nextStatus}.`);

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function addNote(issueId: string, note: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  if (!note.trim()) {
    return { error: "Note cannot be empty." };
  }

  const result = await withOperationalContext(({ db, environmentType }) => {
    const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
    if (!issue) return { error: "Issue not found." };

    logAudit(db, issueId, "note_added", environmentType === "simulation" ? null : user.id, `${user.name}: ${note.trim()}`);

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function markWorkComplete(issueId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
    if (!issue) return { error: "Issue not found." };

    db.update(issues)
      .set({ status: "Reinspection Required", updatedAt: new Date().toISOString() })
      .where(eq(issues.id, issueId))
      .run();
    logAudit(db, issueId, "work_completed", environmentType === "simulation" ? null : user.id, `${user.name} marked work complete; awaiting reinspection.`);

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function resolveIssue(issueId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
    if (!issue) return { error: "Issue not found." };

    db.update(issues)
      .set({ status: "Resolved", resolvedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      .where(eq(issues.id, issueId))
      .run();
    logAudit(db, issueId, "resolved", environmentType === "simulation" ? null : user.id, `${user.name} resolved this issue.`);

    return { success: true as const, issueId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function requestReinspectionFromIssue(issueId: string): Promise<{ error: string } | undefined> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this issue." };

  const result = await withOperationalContext(
    ({ db }): { ok: true; buildingId: string; unitId: string; sourceInspectionId: string | null } | { ok: false; error: string } => {
      const issue = db.select().from(issues).where(eq(issues.id, issueId)).get();
      if (!issue) return { ok: false, error: "Issue not found." };

      db.update(issues)
        .set({ status: "Reinspection Required", updatedAt: new Date().toISOString() })
        .where(eq(issues.id, issueId))
        .run();

      return { ok: true, buildingId: issue.buildingId, unitId: issue.unitRoomId, sourceInspectionId: issue.sourceInspectionId };
    },
  );

  revalidatePath("/", "layout");

  if (!("ok" in result) || !result.ok) {
    return { error: "error" in result ? result.error : "This module is not available in this environment." };
  }

  const params = new URLSearchParams({
    buildingId: result.buildingId,
    unitId: result.unitId,
  });
  if (result.sourceInspectionId) {
    params.set("reinspectionOfId", result.sourceInspectionId);
  }

  redirect(`/inspections/new?${params.toString()}`);
}
