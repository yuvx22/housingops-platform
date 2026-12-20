"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { auditLogs, issues, vendors, workOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { withOperationalContext, type OperationalDb } from "@/lib/environment/operationalDb";

// Real, persisted work-order write path (Phase 3B) -- Simulation only.
// Bayview's Vendors page keeps deriving its view live from Issues/Tasks
// (lib/queries/vendors.ts), completely unchanged; this module never
// touches that table for Bayview. Bounded scope, per the founder's
// explicit instruction: create/derive from an issue, assign a vendor at
// creation (the schema's vendorId is NOT NULL -- there is no
// "unassigned work order" state to model), then schedule / start / mark
// rework required / complete / cancel. No marketplace, no vendor portal,
// no billing, no SLA engine.

export type ActionResult = { error: string } | { success: true; workOrderId: string };

// `actorUserId` is null for a Simulation write -- see
// lib/actions/inspections.ts's saveInspectionToSimulation for why. (Every
// caller of this module is, in practice, always in Simulation -- the
// Vendors page only renders the UI that calls these actions when the
// active environment is Simulation -- but the parameter is threaded
// through explicitly rather than assumed, matching every other module's
// convention.)
function logAudit(db: OperationalDb, entityId: string, action: string, actorUserId: string | null, summary: string) {
  db.insert(auditLogs)
    .values({
      id: `audit-${entityId}-${Date.now()}`,
      entityType: "work_order" as const,
      entityId,
      action,
      actorUserId,
      originType: "human",
      summary,
    })
    .run();
}

export type CreateWorkOrderInput = {
  issueId: string;
  vendorId: string;
};

export async function createWorkOrderFromIssue(input: CreateWorkOrderInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to create a work order." };
  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot create work orders.` };
  }

  const result = await withOperationalContext(({ db, organizationId, environmentType }) => {
    if (environmentType !== "simulation") {
      return { error: "Work order creation is only available in the Simulation environment." };
    }

    const issue = db.select().from(issues).where(eq(issues.id, input.issueId)).get();
    if (!issue) return { error: "Issue not found." };

    const vendor = db.select().from(vendors).where(eq(vendors.id, input.vendorId)).get();
    if (!vendor) return { error: "Vendor not found." };

    const workOrderId = `work-order-${issue.id}-${Date.now()}`;

    db.insert(workOrders)
      .values({
        id: workOrderId,
        organizationId,
        vendorId: vendor.id,
        issueId: issue.id,
        taskId: null,
        buildingId: issue.buildingId,
        status: "Requested",
        priority: issue.priority,
        dueDate: issue.dueDate,
        originType: "human",
      })
      .run();

    logAudit(db, workOrderId, "created", null, `${user.name} created a work order for ${vendor.name} on issue ${issue.id} (${issue.title}).`);

    return { success: true as const, workOrderId };
  });

  revalidatePath("/", "layout");

  return result;
}

async function updateWorkOrderStatus(
  workOrderId: string,
  nextStatus: (typeof workOrders.$inferSelect)["status"],
  auditAction: string,
  summaryVerb: string,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this work order." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    if (environmentType !== "simulation") {
      return { error: "Work order updates are only available in the Simulation environment." };
    }

    const workOrder = db.select().from(workOrders).where(eq(workOrders.id, workOrderId)).get();
    if (!workOrder) return { error: "Work order not found." };

    db.update(workOrders)
      .set({ status: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(workOrders.id, workOrderId))
      .run();
    logAudit(db, workOrderId, auditAction, null, `${user.name} ${summaryVerb} this work order.`);

    return { success: true as const, workOrderId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function reassignWorkOrderVendor(workOrderId: string, vendorId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this work order." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    if (environmentType !== "simulation") {
      return { error: "Work order updates are only available in the Simulation environment." };
    }

    const workOrder = db.select().from(workOrders).where(eq(workOrders.id, workOrderId)).get();
    if (!workOrder) return { error: "Work order not found." };

    const vendor = db.select().from(vendors).where(eq(vendors.id, vendorId)).get();
    if (!vendor) return { error: "Vendor not found." };

    db.update(workOrders)
      .set({ vendorId, updatedAt: new Date().toISOString() })
      .where(eq(workOrders.id, workOrderId))
      .run();
    logAudit(db, workOrderId, "vendor_reassigned", null, `${user.name} reassigned this work order to ${vendor.name}.`);

    return { success: true as const, workOrderId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function scheduleWorkOrder(workOrderId: string): Promise<ActionResult> {
  return updateWorkOrderStatus(workOrderId, "Scheduled", "scheduled", "scheduled");
}

export async function acceptOrStartWorkOrder(workOrderId: string): Promise<ActionResult> {
  return updateWorkOrderStatus(workOrderId, "In Progress", "started", "accepted and started");
}

export async function markWorkOrderComplete(workOrderId: string): Promise<ActionResult> {
  return updateWorkOrderStatus(workOrderId, "Completed", "completed", "marked complete");
}

export async function markWorkOrderReworkRequired(workOrderId: string): Promise<ActionResult> {
  return updateWorkOrderStatus(workOrderId, "Rework Required", "rework_required", "marked failed, rework required");
}

export async function cancelWorkOrder(workOrderId: string): Promise<ActionResult> {
  return updateWorkOrderStatus(workOrderId, "Cancelled", "cancelled", "cancelled");
}
