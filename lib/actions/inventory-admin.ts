"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { auditLogs, buildings, unitRooms, type InventoryStatus } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getAdminBuildingDetail } from "@/lib/queries/inventory-admin";

export type ActionResult = { error: string } | { success: true };

// Read-only counterpart to requireInventoryEditor() below -- gates on
// canAccessAdministration (Supervisor + Admin) rather than canEditInventory
// (Admin only), since Supervisor can view Administration but not edit
// inventory records.
async function requireAdministrationViewer() {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false } as const;
  }

  if (!getRolePermissions(user.roleKey)?.canAccessAdministration) {
    return { ok: false } as const;
  }

  return { ok: true, user } as const;
}

// This is a "use server" export, reachable directly by any authenticated
// client regardless of whether /administration's own page-level gate ever
// rendered the calling component for them -- it must not rely on that page
// gate alone. Returns null on missing authorization, matching the same
// shape the client already handles for "building not found".
export async function loadAdminBuildingDetail(buildingId: string) {
  const auth = await requireAdministrationViewer();
  if (!auth.ok) return null;

  return getAdminBuildingDetail(buildingId);
}

function logAudit(
  entityType: "building" | "unit_room",
  entityId: string,
  action: string,
  actorUserId: string,
  summary: string,
  diff?: Record<string, { before: unknown; after: unknown }>,
) {
  db.insert(auditLogs)
    .values({
      id: `audit-${entityType}-${entityId}-${Date.now()}`,
      entityType,
      entityId,
      action,
      actorUserId,
      originType: "human",
      summary,
      diff: diff ? JSON.stringify(diff) : null,
    })
    .run();
}

// Every operational page that shows a building/unit display name (Units
// workspace, Dashboard, Issues/Tasks/Inspections lists and detail pages, New
// forms, daily summary) reads it live from the database via
// lib/queries/inventory-names.ts — so any admin rename or status change
// needs to invalidate all of them, not just /administration.
function revalidateInventoryDisplayPaths() {
  revalidatePath("/administration");
  revalidatePath("/");
  revalidatePath("/units");
  revalidatePath("/units/[buildingId]", "page");
  revalidatePath("/units/[buildingId]/[unitId]", "page");
  revalidatePath("/issues");
  revalidatePath("/issues/[issueId]", "page");
  revalidatePath("/issues/new");
  revalidatePath("/tasks");
  revalidatePath("/tasks/[taskId]", "page");
  revalidatePath("/tasks/new");
  revalidatePath("/inspections");
  revalidatePath("/inspections/[inspectionId]", "page");
  revalidatePath("/inspections/new");
  revalidatePath("/daily-summary");
}

async function requireInventoryEditor() {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in to edit inventory records." } as const;
  }

  if (!getRolePermissions(user.roleKey)?.canEditInventory) {
    return { ok: false, error: `${user.roleLabel} accounts cannot edit inventory records.` } as const;
  }

  return { ok: true, user } as const;
}

// Renaming or changing status never touches sourceConfidence — a record
// originally imported as "confirmed" stays confirmed after an admin edit.
// The AuditLog entry (not the row itself) is what distinguishes an
// originally-verified fact from a later admin change.
export async function renameBuilding(buildingId: string, displayName: string): Promise<ActionResult> {
  const auth = await requireInventoryEditor();
  if (!auth.ok) return { error: auth.error };

  const trimmed = displayName.trim();
  if (!trimmed) return { error: "Building name cannot be empty." };

  const building = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
  if (!building) return { error: "Building not found." };
  if (building.displayName === trimmed) return { success: true };

  db.update(buildings)
    .set({ displayName: trimmed, updatedAt: new Date().toISOString() })
    .where(eq(buildings.id, buildingId))
    .run();

  logAudit(
    "building",
    buildingId,
    "renamed",
    auth.user.id,
    `${auth.user.name} renamed this building from "${building.displayName}" to "${trimmed}"${
      building.sourceConfidence === "confirmed" ? " (originally verified structural record)." : "."
    }`,
    { displayName: { before: building.displayName, after: trimmed } },
  );

  revalidateInventoryDisplayPaths();
  return { success: true };
}

export async function setBuildingStatus(buildingId: string, status: InventoryStatus): Promise<ActionResult> {
  const auth = await requireInventoryEditor();
  if (!auth.ok) return { error: auth.error };

  const building = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
  if (!building) return { error: "Building not found." };
  if (building.status === status) return { success: true };

  db.update(buildings)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(buildings.id, buildingId))
    .run();

  logAudit(
    "building",
    buildingId,
    status === "inactive" ? "deactivated" : "restored",
    auth.user.id,
    `${auth.user.name} ${status === "inactive" ? "deactivated" : "restored"} this building.`,
    { status: { before: building.status, after: status } },
  );

  revalidateInventoryDisplayPaths();
  return { success: true };
}

export async function renameUnit(unitId: string, displayName: string): Promise<ActionResult> {
  const auth = await requireInventoryEditor();
  if (!auth.ok) return { error: auth.error };

  const trimmed = displayName.trim();
  if (!trimmed) return { error: "Unit name cannot be empty." };

  const unit = db.select().from(unitRooms).where(eq(unitRooms.id, unitId)).get();
  if (!unit) return { error: "Unit not found." };
  if (unit.displayName === trimmed) return { success: true };

  db.update(unitRooms)
    .set({ displayName: trimmed })
    .where(eq(unitRooms.id, unitId))
    .run();

  logAudit(
    "unit_room",
    unitId,
    "renamed",
    auth.user.id,
    `${auth.user.name} renamed this unit from "${unit.displayName}" to "${trimmed}"${
      unit.sourceConfidence === "confirmed" ? " (originally verified structural record)." : "."
    }`,
    { displayName: { before: unit.displayName, after: trimmed } },
  );

  revalidateInventoryDisplayPaths();
  return { success: true };
}

export async function setUnitStatus(unitId: string, status: InventoryStatus): Promise<ActionResult> {
  const auth = await requireInventoryEditor();
  if (!auth.ok) return { error: auth.error };

  const unit = db.select().from(unitRooms).where(eq(unitRooms.id, unitId)).get();
  if (!unit) return { error: "Unit not found." };
  if (unit.status === status) return { success: true };

  db.update(unitRooms)
    .set({ status })
    .where(eq(unitRooms.id, unitId))
    .run();

  logAudit(
    "unit_room",
    unitId,
    status === "inactive" ? "deactivated" : "restored",
    auth.user.id,
    `${auth.user.name} ${status === "inactive" ? "deactivated" : "restored"} this unit.`,
    { status: { before: unit.status, after: status } },
  );

  revalidateInventoryDisplayPaths();
  return { success: true };
}
