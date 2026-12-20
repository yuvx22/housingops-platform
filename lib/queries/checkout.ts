import { desc, eq } from "drizzle-orm";

import { getBuildingUnits as getStructuralBuildingUnits, unitBuildings as structuralUnitBuildings } from "@/data/units";
import { db as bayviewDb } from "@/db";
import { auditLogs, checkoutRecords, inspections, issues, locations, tasks } from "@/db/schema";
import type { OperationalContext, OperationalDb } from "@/lib/environment/operationalDb";
import { getBuildingDisplayNames, getUnitDisplayNames } from "@/lib/queries/inventory-names";
import { resolveUnitContextFromDb } from "@/lib/queries/operationalUnitContext";

// Bayview's own unit-context resolution -- unchanged. See
// lib/queries/issues.ts for the identical pattern and rationale.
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

function toHousingCheckout(
  checkout: typeof checkoutRecords.$inferSelect,
  buildingNames: Map<string, string>,
  unitNames: Map<string, string>,
  db: OperationalDb,
  environmentType: OperationalContext["environmentType"],
) {
  const { building, unit } =
    environmentType === "simulation"
      ? resolveUnitContextFromDb(db, checkout.buildingId, checkout.unitRoomId, buildingNames, unitNames)
      : getBayviewUnitContext(checkout.buildingId, checkout.unitRoomId, buildingNames, unitNames);
  if (!building || !unit) return null;

  return {
    id: checkout.id,
    buildingId: building.id,
    buildingName: building.name,
    location: building.location,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    roomOrSpace: checkout.spaceName ?? (unit as { floor?: string }).floor ?? "Unassigned",
    status: checkout.status,
    raReviewStatus: checkout.raReviewStatus,
    keyStatus: checkout.keyStatus,
    trashPresent: checkout.trashPresent,
    damageNoted: checkout.damageNoted,
    furnitureConcern: checkout.furnitureConcern,
    followUpNeeded: checkout.followUpNeeded,
    inspectionHandoffStatus: checkout.inspectionHandoffStatus,
    checkoutDate: checkout.checkoutDate,
  };
}

// Every exported function below accepts an optional `context`, defaulting
// to Bayview's real connection -- see lib/queries/issues.ts's identical
// note. Every existing call site keeps its exact current behavior
// unchanged; only environment-aware pages pass a real Simulation context.

export function getHousingCheckouts(context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const buildingNames = getBuildingDisplayNames(db);
  const unitNames = getUnitDisplayNames(db);
  return db
    .select()
    .from(checkoutRecords)
    .all()
    .map((row) => toHousingCheckout(row, buildingNames, unitNames, db, environmentType))
    .filter((checkout) => checkout !== null);
}

export function getCheckoutLocations(context?: OperationalContext) {
  if (context?.environmentType === "simulation") {
    return context.db.select({ name: locations.name }).from(locations).all().map((row) => row.name);
  }
  return Array.from(new Set(structuralUnitBuildings.map((building) => building.location)));
}

export function getCheckoutById(checkoutId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const row = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
  return row ? toHousingCheckout(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType) : undefined;
}

export function getCheckoutsForUnit(unitRoomId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const buildingNames = getBuildingDisplayNames(db);
  const unitNames = getUnitDisplayNames(db);
  return db
    .select()
    .from(checkoutRecords)
    .where(eq(checkoutRecords.unitRoomId, unitRoomId))
    .all()
    .map((row) => toHousingCheckout(row, buildingNames, unitNames, db, environmentType))
    .filter((checkout) => checkout !== null);
}

export function getCheckoutDetail(checkoutId: string, context?: OperationalContext) {
  const db = context?.db ?? bayviewDb;
  const environmentType = context?.environmentType ?? "legacy";
  const row = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
  if (!row) return undefined;

  const checkout = toHousingCheckout(row, getBuildingDisplayNames(db), getUnitDisplayNames(db), db, environmentType);
  if (!checkout) return undefined;

  const linkedInspectionRow = row.relatedInspectionId
    ? db.select().from(inspections).where(eq(inspections.id, row.relatedInspectionId)).get()
    : undefined;
  const linkedInspection = linkedInspectionRow
    ? {
        id: linkedInspectionRow.id,
        inspectionType: linkedInspectionRow.inspectionType,
        status: linkedInspectionRow.status,
        scheduledDate: linkedInspectionRow.scheduledDate,
      }
    : null;

  const relatedIssueRows = db.select().from(issues).where(eq(issues.unitRoomId, row.unitRoomId)).all();
  const relatedIssues = relatedIssueRows.slice(0, 6).map((issue) => ({
    id: issue.id,
    title: issue.title,
    status: issue.status,
    priority: issue.priority,
  }));

  const relatedTaskRows = db.select().from(tasks).where(eq(tasks.unitRoomId, row.unitRoomId)).all();
  const relatedTasks = relatedTaskRows.slice(0, 6).map((task) => ({
    id: task.id,
    title: task.title,
    status: task.status,
    dueDate: task.dueDate,
  }));

  const auditRows = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.entityId, checkoutId))
    .orderBy(desc(auditLogs.createdAt))
    .all();

  const timeline = [
    {
      id: "timeline-created",
      label: "Checkout logged",
      date: row.createdAt.slice(0, 10),
      complete: true,
      description: `Checkout record opened for ${checkout.unitIdentifier}.`,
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

  return {
    checkout,
    notes: row.notes,
    timeline,
    linkedInspection,
    relatedIssues,
    relatedTasks,
    recentActivity,
  };
}

export type CheckoutReadinessSignal = {
  total: number;
  completed: number;
  pending: number;
  readyForInspection: number;
  improper: number;
  percentComplete: number;
};

export function getCheckoutReadinessSignal(context?: OperationalContext): CheckoutReadinessSignal {
  const db = context?.db ?? bayviewDb;
  const rows = db.select().from(checkoutRecords).all();
  const completed = rows.filter((row) => row.status === "Completed").length;
  const pending = rows.filter((row) => row.status === "Pending").length;
  const readyForInspection = rows.filter((row) => row.status === "Ready for Inspection").length;
  const improper = rows.filter((row) => row.status === "Improper Checkout").length;

  return {
    total: rows.length,
    completed,
    pending,
    readyForInspection,
    improper,
    percentComplete: rows.length === 0 ? 0 : Math.round((completed / rows.length) * 100),
  };
}
