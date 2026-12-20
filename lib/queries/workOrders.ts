import { desc, eq } from "drizzle-orm";

import { issues, vendors, workOrders } from "@/db/schema";
import type { OperationalContext } from "@/lib/environment/operationalDb";
import { resolveUnitContextFromDb } from "@/lib/queries/operationalUnitContext";

// Real, persisted work-order reads for the Simulation environment (Phase
// 3B). Deliberately NOT used by Bayview -- lib/queries/vendors.ts's
// existing getVendorWorkOrders() (a live derivation from Issues/Tasks by
// category matching) stays completely unchanged for Bayview, exactly as
// it always has been. Simulation gets its own, genuinely persisted
// work_orders table instead of that heuristic, per the founder's explicit
// instruction that Simulation must not reconstruct work-order state from
// string matching.

export type SimulationWorkOrder = {
  id: string;
  status: (typeof workOrders.$inferSelect)["status"];
  priority: (typeof workOrders.$inferSelect)["priority"];
  dueDate: string | null;
  vendorId: string;
  vendorName: string;
  vendorCategory: string;
  issueId: string | null;
  issueTitle: string | null;
  buildingId: string | null;
  buildingName: string | null;
  unitIdentifier: string | null;
  createdAt: string;
  updatedAt: string;
};

export function getSimulationWorkOrders(context: OperationalContext): SimulationWorkOrder[] {
  const { db } = context;
  const rows = db.select().from(workOrders).orderBy(desc(workOrders.createdAt)).all();
  const vendorRows = db.select().from(vendors).all();
  const vendorById = new Map(vendorRows.map((vendor) => [vendor.id, vendor]));

  return rows.map((row) => {
    const vendor = vendorById.get(row.vendorId);
    const issue = row.issueId ? db.select().from(issues).where(eq(issues.id, row.issueId)).get() : undefined;
    const unitContext = issue
      ? resolveUnitContextFromDb(db, issue.buildingId, issue.unitRoomId, new Map(), new Map())
      : undefined;

    return {
      id: row.id,
      status: row.status,
      priority: row.priority,
      dueDate: row.dueDate,
      vendorId: row.vendorId,
      vendorName: vendor?.name ?? "Unknown vendor",
      vendorCategory: vendor?.category ?? "Unknown",
      issueId: row.issueId,
      issueTitle: issue?.title ?? null,
      buildingId: row.buildingId,
      buildingName: unitContext?.building?.name ?? null,
      unitIdentifier: unitContext?.unit?.identifier ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

export type SimulationOpenIssueOption = {
  id: string;
  title: string;
  category: string;
  priority: string;
  buildingName: string;
  unitIdentifier: string;
};

// Issues eligible to have a work order created against them -- open (not
// already resolved) and not already carrying an active (non-cancelled,
// non-completed) work order, so the founder isn't offered to double up.
export function getSimulationOpenIssuesForWorkOrder(context: OperationalContext): SimulationOpenIssueOption[] {
  const { db } = context;
  const issueRows = db.select().from(issues).all().filter((issue) => issue.status !== "Resolved");
  const existingWorkOrders = db.select().from(workOrders).all();
  const issueIdsWithActiveWorkOrder = new Set(
    existingWorkOrders
      .filter((wo) => wo.status !== "Completed" && wo.status !== "Cancelled")
      .map((wo) => wo.issueId)
      .filter((id): id is string => Boolean(id)),
  );

  return issueRows
    .filter((issue) => !issueIdsWithActiveWorkOrder.has(issue.id))
    .map((issue) => {
      const unitContext = resolveUnitContextFromDb(db, issue.buildingId, issue.unitRoomId, new Map(), new Map());
      return {
        id: issue.id,
        title: issue.title,
        category: issue.category,
        priority: issue.priority,
        buildingName: unitContext.building?.name ?? "Unknown building",
        unitIdentifier: unitContext.unit?.identifier ?? "Unknown unit",
      };
    });
}

export type SimulationVendorOption = {
  id: string;
  name: string;
  category: string;
  status: string;
};

export function getSimulationVendorOptions(context: OperationalContext): SimulationVendorOption[] {
  return context.db
    .select()
    .from(vendors)
    .all()
    .map((vendor) => ({ id: vendor.id, name: vendor.name, category: vendor.category, status: vendor.status }));
}
