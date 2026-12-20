import { desc, eq } from "drizzle-orm";

import { getInventorySpaceNames, resolveSpaceDisplayName } from "@/data/inventory-selection";
import { getBuildingUnits as getStructuralBuildingUnits, unitBuildings as structuralUnitBuildings } from "@/data/units";
import { db as bayviewDb } from "@/db";
import { auditLogs, inspectionItems, inspections, locations, tasks, users } from "@/db/schema";
import { issues as issuesTable } from "@/db/schema";
import { getOperationalClock } from "@/lib/clock";
import type { OperationalContext, OperationalDb } from "@/lib/environment/operationalDb";
import { getAttachmentsForEntity } from "@/lib/queries/attachments";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";
import { resolveUnitContextFromDb } from "@/lib/queries/operationalUnitContext";

const prioritySeverity: Record<string, number> = { Low: 1, Medium: 2, High: 3, Urgent: 4 };

// Bayview's own unit-context resolution -- unchanged, still resolves from
// data/units.ts's hardcoded, verified structural constant. Simulation uses
// lib/queries/operationalUnitContext.ts's database-backed resolver instead
// (see getUnitContextForEnvironment below); every existing call site here
// that doesn't pass a context keeps hitting this exact function, exactly
// as before.
function getBayviewUnitContext(
  buildingId: string,
  unitRoomId: string,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
) {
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

function toHousingIssue(
  issue: typeof issuesTable.$inferSelect,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
  db: OperationalDb,
  environmentType: OperationalContext["environmentType"],
) {
  // Simulation's unit context has no roomLabels/floor-plan concept to run
  // getInventorySpaceNames/resolveSpaceDisplayName against (that's
  // Bayview's verified-inventory-specific display logic) -- its spaceName
  // is already the real, human-authored space label
  // (lib/simulation/university.ts's seed), so it's used directly. Branching
  // this early (rather than merging into one generic `unit` variable first)
  // keeps each branch's own richer type intact -- Bayview's `unit` really
  // is a full UnitDetail, simulation's really is the narrower
  // OperationalUnitContext shape, and neither needs a cast into the other.
  let building: { id: string; name: string; location: string } | undefined;
  let unit: { id: string; identifier: string } | undefined;
  let roomOrSpace: string;

  if (environmentType === "simulation") {
    const context = resolveUnitContextFromDb(db, issue.buildingId, issue.unitRoomId, buildingNames, unitNames);
    building = context.building;
    unit = context.unit;
    roomOrSpace = issue.spaceName ?? context.unit?.floor ?? "Unassigned";
  } else {
    const context = getBayviewUnitContext(issue.buildingId, issue.unitRoomId, buildingNames, unitNames);
    building = context.building;
    unit = context.unit;
    roomOrSpace = issue.spaceName
      ? resolveSpaceDisplayName(issue.spaceName, context.unit ? getInventorySpaceNames(context.unit) : [])
      : (context.unit?.floor ?? "Unassigned");
  }

  if (!building || !unit) return null;

  return {
    id: issue.id,
    title: issue.title,
    location: building.location,
    buildingId: building.id,
    buildingName: building.name,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    roomOrSpace,
    category: issue.category,
    priority: issue.priority,
    status: issue.status,
    assignedTeam: issue.assignedTeam,
    createdDate: issue.createdAt.slice(0, 10),
    dueDate: issue.dueDate,
    moveInBlocker: issue.moveInBlocker,
    severity: prioritySeverity[issue.priority] + (issue.moveInBlocker ? 2 : 0),
  };
}

// Every exported function below accepts an optional `context`, defaulting
// to Bayview's real connection -- every existing call site (the
// Assistant's knowledge tools, lib/reports/daily-summary.ts,
// lib/queries/vendors.ts, and every page that doesn't yet pass a context)
// keeps its exact current behavior unchanged. Only the environment-aware
// pages (app/issues/page.tsx, app/issues/[issueId]/page.tsx) pass a real
// Simulation context when Simulation is active.

export function getHousingIssues(context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const buildingNames = getBuildingDisplayNames(db);
  const unitNames = getUnitDisplayNames(db);
  return db
    .select()
    .from(issuesTable)
    .all()
    .map((row) => toHousingIssue(row, buildingNames, unitNames, db, environmentType))
    .filter((issue) => issue !== null);
}

export function getIssueLocations(context?: OperationalContext) {
  if (context?.environmentType === "simulation") {
    return context.db.select({ name: locations.name }).from(locations).all().map((row) => row.name);
  }
  return Array.from(new Set(structuralUnitBuildings.map((building) => building.location)));
}

export function getIssueById(issueId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const row = db.select().from(issuesTable).where(eq(issuesTable.id, issueId)).get();
  return row ? toHousingIssue(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType) : undefined;
}

function getUserName(userId: string | null, db: OperationalDb) {
  if (!userId) return "Unassigned";
  const user = db.select({ name: users.name }).from(users).where(eq(users.id, userId)).get();
  return user?.name ?? "Unassigned";
}

export function getIssueDetail(issueId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const clock = context?.clock ?? getOperationalClock("legacy");

  const row = db.select().from(issuesTable).where(eq(issuesTable.id, issueId)).get();
  if (!row) return undefined;

  const issue = toHousingIssue(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType);
  if (!issue) return undefined;

  const overdue = row.status !== "Resolved" && row.dueDate < clock.today();

  const sourceInspection = row.sourceInspectionId
    ? db.select().from(inspections).where(eq(inspections.id, row.sourceInspectionId)).get()
    : undefined;
  const sourceItem = row.sourceInspectionItemId
    ? db.select().from(inspectionItems).where(eq(inspectionItems.id, row.sourceInspectionItemId)).get()
    : undefined;
  const inspectionSource = sourceInspection
    ? {
        inspectionType: sourceInspection.inspectionType,
        inspectedBy: getUserName(sourceInspection.inspectorUserId, db),
        inspectionDate: sourceInspection.scheduledDate,
        sourceSpace: issue.roomOrSpace,
        findingLabel: sourceItem?.label,
        inspectionId: sourceInspection.id,
      }
    : {
        inspectionType: "Not linked to an inspection",
        inspectedBy: getUserName(row.reportedByUserId, db),
        inspectionDate: row.createdAt.slice(0, 10),
        sourceSpace: issue.roomOrSpace,
        findingLabel: undefined as string | undefined,
        inspectionId: undefined as string | undefined,
      };

  const reinspections = sourceInspection
    ? db.select().from(inspections).where(eq(inspections.reinspectionOfId, sourceInspection.id)).all()
    : [];
  const reinspectionHistory = reinspections.map((reinspection) => ({
    id: reinspection.id,
    date: reinspection.scheduledDate,
    result:
      reinspection.status === "Completed"
        ? ("Passed" as const)
        : reinspection.status === "Reinspection Required"
          ? ("Needs Follow-Up" as const)
          : ("Pending" as const),
    notes: `${reinspection.inspectionType} — ${reinspection.status}.`,
  }));

  const relatedTaskRows = db.select().from(tasks).where(eq(tasks.relatedIssueId, issueId)).all();
  const relatedTasks = relatedTaskRows.map((task) => ({
    id: task.id,
    title: task.title,
    owner: task.assignedTeam,
    status: task.status === "Completed" ? ("Resolved" as const) : ("Open" as const),
    dueDate: task.dueDate,
  }));

  const auditRows = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.entityId, issueId))
    .orderBy(desc(auditLogs.createdAt))
    .all();

  const timeline = [
    {
      id: "timeline-created",
      label: "Issue logged",
      date: row.createdAt.slice(0, 10),
      complete: true,
      description: `Reported by ${getUserName(row.reportedByUserId, db)}.`,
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

  const recentActivity = auditRows.slice(0, 6).map((entry) => ({
    id: entry.id,
    title: entry.action.replace(/_/g, " "),
    description: entry.summary,
    time: entry.createdAt,
  }));

  const evidence = getAttachmentsForEntity("issue", issueId, db).map((attachment) => ({
    id: attachment.id,
    label: attachment.fileName,
    description: `${attachment.mimeType ?? "file"} · ${Math.round((attachment.sizeBytes ?? 0) / 1024)} KB`,
    capturedAt: attachment.createdAt.slice(0, 10),
    url: attachment.url,
    mimeType: attachment.mimeType,
  }));

  return {
    issue,
    description: row.description,
    overdue,
    evidence,
    timeline,
    inspectionSource,
    reinspectionHistory,
    relatedTasks,
    recentActivity,
    resolutionNotes: row.resolutionNotes ?? "No resolution notes recorded yet.",
  };
}
