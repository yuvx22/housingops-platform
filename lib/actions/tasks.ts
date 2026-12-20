"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { taskStaffMembers, type TaskPriority, type TaskTeam, type TaskType } from "@/data/tasks";
import { auditLogs, taskTeamValues, tasks, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { withOperationalContext, type OperationalDb } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { resolveOptionalUnitSelection } from "@/lib/queries/operationalUnitContext";

export type CreateTaskInput = {
  title: string;
  taskType: TaskType | "";
  priority: TaskPriority | "";
  assignedTeam: TaskTeam | "";
  assignedStaff: string;
  dueDate: string;
  dueTime: string;
  instructions: string;
  evidencePlaceholder: boolean;
  buildingId: string;
  unitId: string;
  space: string;
  linkedIssueId?: string;
};

export type ActionResult = { error: string } | { success: true; taskId: string };

// `actorUserId` is null for a Simulation write -- see
// lib/actions/inspections.ts's saveInspectionToSimulation for why.
function logAudit(db: OperationalDb, entityId: string, action: string, actorUserId: string | null, summary: string) {
  db.insert(auditLogs)
    .values({
      id: `audit-${entityId}-${Date.now()}`,
      entityType: "task" as const,
      entityId,
      action,
      actorUserId,
      originType: "human",
      summary,
    })
    .run();
}

// Real simulation staff roster (Phase 3B) -- unlike Bayview's fixed mock
// names (data/tasks.ts's taskStaffMembers, kept unchanged for Bayview),
// Simulation has genuinely seeded user accounts
// (lib/simulation/university.ts). Cycling through them for "assign next
// staff" is more honest than inventing a second fake roster for a
// database-backed environment. "Unassigned" is always the first stop in
// the cycle, matching Bayview's existing taskStaffMembers convention.
function getSimulationStaffCycle(db: OperationalDb): string[] {
  const names = db.select({ name: users.name }).from(users).orderBy(users.id).all().map((row) => row.name);
  return ["Unassigned", ...names];
}

export async function createTask(input: CreateTaskInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to create a task." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot create tasks.` };
  }

  if (!input.taskType || !input.priority || !input.assignedTeam) {
    return { error: "Complete all required fields before submitting." };
  }

  const repository = await getActiveRepository();

  const result = await withOperationalContext(({ db, organizationId, environmentType }) => {
    const selection = resolveOptionalUnitSelection(environmentType, repository, input.buildingId, input.unitId);
    const taskId = `task-${Date.now()}`;
    const actorUserId = environmentType === "simulation" ? null : user.id;

    db.insert(tasks)
      .values({
        id: taskId,
        organizationId: organizationId,
        title: input.title,
        taskType: input.taskType as TaskType,
        buildingId: selection?.buildingId ?? null,
        unitRoomId: selection?.unitId ?? null,
        spaceName: input.space || selection?.defaultSpaceName || null,
        assignedStaffName: input.assignedStaff || "Unassigned",
        assignedTeam: input.assignedTeam as TaskTeam,
        priority: input.priority as TaskPriority,
        status: "Unassigned",
        instructions: input.instructions,
        evidencePlaceholder: input.evidencePlaceholder,
        dueDate: input.dueDate,
        dueTime: input.dueTime,
        relatedIssueId: input.linkedIssueId || null,
        createdByUserId: actorUserId,
        originType: "human",
      })
      .run();

    logAudit(db, taskId, "created", actorUserId, `${user.name} created this task${input.linkedIssueId ? ` from issue ${input.linkedIssueId}` : ""}.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function assignNextStaff(taskId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    const staffCycle: string[] = environmentType === "simulation" ? getSimulationStaffCycle(db) : taskStaffMembers;
    const currentIndex = staffCycle.indexOf(task.assignedStaffName);
    const nextStaff = staffCycle[(currentIndex + 1) % staffCycle.length];
    const nextStatus = nextStaff === "Unassigned" ? "Unassigned" : "Assigned";

    db.update(tasks)
      .set({ assignedStaffName: nextStaff, status: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(tasks.id, taskId))
      .run();
    logAudit(db, taskId, "reassigned", environmentType === "simulation" ? null : user.id, `${user.name} assigned this task to ${nextStaff}.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function startTask(taskId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    db.update(tasks).set({ status: "In Progress", updatedAt: new Date().toISOString() }).where(eq(tasks.id, taskId)).run();
    logAudit(db, taskId, "started", environmentType === "simulation" ? null : user.id, `${user.name} started this task.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function markBlocked(taskId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    db.update(tasks).set({ status: "Blocked", updatedAt: new Date().toISOString() }).where(eq(tasks.id, taskId)).run();
    logAudit(db, taskId, "blocked", environmentType === "simulation" ? null : user.id, `${user.name} marked this task blocked.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function addNote(taskId: string, note: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  if (!note.trim()) {
    return { error: "Note cannot be empty." };
  }

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    logAudit(db, taskId, "note_added", environmentType === "simulation" ? null : user.id, `${user.name}: ${note.trim()}`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function completeTask(taskId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    db.update(tasks).set({ status: "Completed", updatedAt: new Date().toISOString() }).where(eq(tasks.id, taskId)).run();
    logAudit(db, taskId, "completed", environmentType === "simulation" ? null : user.id, `${user.name} completed this task.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function reassignTeam(taskId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this task." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
    if (!task) return { error: "Task not found." };

    const currentIndex = taskTeamValues.indexOf(task.assignedTeam);
    const nextTeam = taskTeamValues[(currentIndex + 1) % taskTeamValues.length];

    db.update(tasks).set({ assignedTeam: nextTeam, updatedAt: new Date().toISOString() }).where(eq(tasks.id, taskId)).run();
    logAudit(db, taskId, "reassigned", environmentType === "simulation" ? null : user.id, `${user.name} reassigned this task to ${nextTeam}.`);

    return { success: true as const, taskId };
  });

  revalidatePath("/", "layout");

  return result;
}
