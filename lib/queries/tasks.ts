import { desc, eq } from "drizzle-orm";

import { getBuildingUnits as getStructuralBuildingUnits, unitBuildings as structuralUnitBuildings } from "@/data/units";
import { db as bayviewDb } from "@/db";
import { auditLogs, issues as issuesTable, locations, tasks as tasksTable, users } from "@/db/schema";
import { getOperationalClock } from "@/lib/clock";
import type { OperationalContext, OperationalDb } from "@/lib/environment/operationalDb";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";
import { resolveUnitContextFromDb } from "@/lib/queries/operationalUnitContext";

// Bayview's own unit-context resolution -- unchanged. See
// lib/queries/issues.ts for the identical pattern and rationale.
function getBayviewUnitContext(
  buildingId: string | null,
  unitRoomId: string | null,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
) {
  if (!buildingId || !unitRoomId) return { building: undefined, unit: undefined };

  const structuralBuilding = structuralUnitBuildings.find((candidate) => candidate.id === buildingId);
  const structuralUnit = structuralBuilding
    ? getStructuralBuildingUnits(structuralBuilding).find((candidate) => candidate.id === unitRoomId)
    : undefined;

  const building = structuralBuilding
    ? { ...structuralBuilding, name: buildingNames.get(structuralBuilding.id) ?? structuralBuilding.name }
    : undefined;
  const unit = structuralUnit
    ? { ...structuralUnit, identifier: unitNames.get(structuralUnit.id) ?? structuralUnit.identifier }
    : undefined;

  return { building, unit };
}

function toHousingTask(
  task: typeof tasksTable.$inferSelect,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
  db: OperationalDb,
  environmentType: OperationalContext["environmentType"],
) {
  const { building, unit } =
    environmentType === "simulation"
      ? resolveUnitContextFromDb(db, task.buildingId, task.unitRoomId, buildingNames, unitNames)
      : getBayviewUnitContext(task.buildingId, task.unitRoomId, buildingNames, unitNames);

  return {
    id: task.id,
    title: task.title,
    taskType: task.taskType,
    location: building?.location ?? "Unassigned",
    buildingId: task.buildingId ?? undefined,
    buildingName: building?.name ?? "Unassigned",
    unitId: task.unitRoomId ?? undefined,
    unitIdentifier: unit?.identifier,
    assignedStaff: task.assignedStaffName,
    assignedTeam: task.assignedTeam,
    priority: task.priority,
    status: task.status,
    createdDate: task.createdAt.slice(0, 10),
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    relatedReference: task.relatedIssueId ?? task.relatedInspectionId ?? undefined,
  };
}

// Every exported function below accepts an optional `context`, defaulting
// to Bayview's real connection -- see lib/queries/issues.ts's identical
// note. Every existing call site keeps its exact current behavior
// unchanged; only environment-aware pages pass a real Simulation context.

export function getHousingTasks(context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const buildingNames = getBuildingDisplayNames(db);
  const unitNames = getUnitDisplayNames(db);
  return db
    .select()
    .from(tasksTable)
    .all()
    .map((row) => toHousingTask(row, buildingNames, unitNames, db, environmentType));
}

export function getTaskLocations(context?: OperationalContext) {
  if (context?.environmentType === "simulation") {
    return context.db.select({ name: locations.name }).from(locations).all().map((row) => row.name);
  }
  return Array.from(new Set(structuralUnitBuildings.map((building) => building.location)));
}

export function getTaskById(taskId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const row = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  return row ? toHousingTask(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType) : undefined;
}

const typeContextByTaskType: Record<string, { label: string; details: Array<{ label: string; value: string }> }> = {
  Inspection: { label: "Inspection context", details: [{ label: "Focus", value: "Complete a full space-by-space inspection." }] },
  Reinspection: { label: "Reinspection context", details: [{ label: "Focus", value: "Verify prior blockers are cleared." }] },
  "Vendor Escort": { label: "Vendor escort context", details: [{ label: "Focus", value: "Coordinate vendor access and supervision." }] },
  "Maintenance Follow-Up": { label: "Maintenance context", details: [{ label: "Focus", value: "Resolve the linked maintenance issue." }] },
  "Cleaning Verification": { label: "Cleaning context", details: [{ label: "Focus", value: "Confirm cleaning and trash removal is complete." }] },
  "Final Walkthrough": { label: "Walkthrough context", details: [{ label: "Focus", value: "Confirm move-in readiness end to end." }] },
  "General Operations": { label: "Operations context", details: [{ label: "Focus", value: "General operational follow-up." }] },
};

const completionRequirementsByTaskType: Record<string, string[]> = {
  Inspection: ["All spaces reviewed", "Findings logged as issues where needed"],
  Reinspection: ["Prior blockers reverified", "Status updated on the source issue"],
  "Vendor Escort": ["Vendor signed in and out", "Work confirmed complete on site"],
  "Maintenance Follow-Up": ["Repair completed", "Linked issue marked resolved or reinspected"],
  "Cleaning Verification": ["Space inspected for cleanliness", "Trash and residue cleared"],
  "Final Walkthrough": ["Unit confirmed move-in ready", "Readiness checklist complete"],
  "General Operations": ["Task objective confirmed complete"],
};

function getUserName(userId: string | null, db: OperationalDb) {
  if (!userId) return "Unassigned";
  const user = db.select({ name: users.name }).from(users).where(eq(users.id, userId)).get();
  return user?.name ?? "Unassigned";
}

export function getTaskDetail(taskId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const clock = context?.clock ?? getOperationalClock("legacy");

  const row = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  if (!row) return null;

  const task = toHousingTask(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType);
  const overdue = row.status !== "Completed" && row.dueDate < clock.today();
  const blocked = row.status === "Blocked";

  const linkedIssue = row.relatedIssueId
    ? db.select().from(issuesTable).where(eq(issuesTable.id, row.relatedIssueId)).get()
    : undefined;
  const linkedReferenceDescription = linkedIssue
    ? `Linked to issue ${linkedIssue.id}: ${linkedIssue.title}.`
    : row.relatedInspectionId
      ? `Linked to inspection ${row.relatedInspectionId}.`
      : "No linked issue or inspection.";

  const typeContext = typeContextByTaskType[row.taskType] ?? typeContextByTaskType["General Operations"];
  const completionRequirements =
    completionRequirementsByTaskType[row.taskType] ?? completionRequirementsByTaskType["General Operations"];

  const checklist = [
    { id: `${taskId}-check-assigned`, label: "Task assigned", complete: row.status !== "Unassigned", required: true },
    {
      id: `${taskId}-check-in-progress`,
      label: "Work started",
      complete: ["In Progress", "Completed"].includes(row.status),
      required: true,
    },
    {
      id: `${taskId}-check-complete`,
      label: "Work verified complete",
      complete: row.status === "Completed",
      required: true,
    },
  ];

  const auditRows = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.entityId, taskId))
    .orderBy(desc(auditLogs.createdAt))
    .all();

  const assignmentHistory = auditRows
    .filter((entry) => entry.action === "created" || entry.action === "reassigned")
    .map((entry) => ({
      id: entry.id,
      date: entry.createdAt.slice(0, 10),
      actor: getUserName(entry.actorUserId, db),
      description: entry.summary,
    }));
  if (assignmentHistory.length === 0) {
    assignmentHistory.push({
      id: `${taskId}-created`,
      date: row.createdAt.slice(0, 10),
      actor: getUserName(row.createdByUserId, db),
      description: `Task created and assigned to ${row.assignedTeam}.`,
    });
  }

  const timeline = [
    {
      id: "timeline-created",
      label: "Created",
      date: row.createdAt.slice(0, 10),
      complete: true,
      description: `Created by ${getUserName(row.createdByUserId, db)}.`,
    },
    ...auditRows
      .filter((entry) => entry.action !== "created")
      .map((entry) => ({
        id: `timeline-${entry.id}`,
        label: entry.action.replace(/_/g, " "),
        date: entry.createdAt.slice(0, 10),
        complete: true,
        description: entry.summary,
      })),
  ];

  const notes = auditRows
    .filter((entry) => entry.action === "note_added")
    .map((entry) => ({
      id: entry.id,
      author: getUserName(entry.actorUserId, db),
      date: entry.createdAt.slice(0, 10),
      body: entry.summary,
    }));

  const recentActivity = auditRows.slice(0, 6).map((entry) => ({
    id: entry.id,
    title: entry.action.replace(/_/g, " "),
    description: entry.summary,
    time: entry.createdAt,
  }));

  return {
    task,
    instructions: row.instructions,
    accessDetails: task.buildingName
      ? `Standard staff access via master key checkout for ${task.buildingName}.`
      : "Standard staff access via master key checkout.",
    linkedReferenceDescription,
    overdue,
    blocked,
    typeContext,
    checklist,
    assignmentHistory,
    timeline,
    notes,
    recentActivity,
    completionRequirements,
  };
}
